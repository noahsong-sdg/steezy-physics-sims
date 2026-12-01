"""Score current-target isotope reaction rates and independent proposal spectra."""
from copy import deepcopy
import json
import os
from pathlib import Path
import subprocess
import sys
import numpy as np
import openmc
from activation_response_closure import ROOT, PARENT, STACK, XS, prepare, summarize, sha, verify
from activation_rates import read_cross_sections
from activation_spectrum import energy_edges
from audit_stratified_activation import source_check

DATA = Path(os.environ.get('MASS_SPINNER_ACTIVATION_DATA', '/Users/noahs/Developer/fusion-framework-benchmark/activation-data'))
EDGES = np.r_[-np.array([1., .2, .02, .002, .0002, .00002, .000002]), 0.,
    np.array([.000002, .00002, .0002, .002, .02, .2, 1.])]


def alternate_sources(original):
    sources = []
    for old in original:
        for low, high in zip(EDGES, EDGES[1:]):
            source = deepcopy(old)
            source.angle = openmc.stats.PolarAzimuthal(mu=openmc.stats.Uniform(low, high), phi=openmc.stats.Uniform(0., 2*np.pi))
            source.strength *= (high-low)/2
            sources.append(source)
    return sources


def setup(backing, seed, particles, batches, folder):
    meta = prepare(backing, 16, seed, particles, 'windows', folder, batches=batches)
    model = openmc.Model.from_xml(*(folder/f'{n}.xml' for n in ('geometry', 'materials', 'settings', 'tallies')))
    parent = PARENT/f'{backing}-r4-z16-s101'
    original = openmc.Settings.from_xml(parent/'settings.xml')
    model.settings.source = alternate_sources(original.source)
    checked = deepcopy(model.settings)
    moments = source_check(checked, original, EDGES)
    source = json.loads((parent/'baseline/source.json').read_text())
    mesh_filter = model.tallies[0].filters[0]
    target_cells = model.tallies[0].filters[1]
    energy_records = []
    for level in (1, 2):
        edges = energy_edges(source, level)
        tally = openmc.Tally(name=f'activation spectrum {level}')
        tally.filters = [mesh_filter, target_cells, openmc.EnergyFilter(edges), openmc.ParticleFilter(['neutron'])]
        tally.scores, tally.estimator = ['flux'], 'tracklength'
        model.tallies.append(tally)
        energy_records.append(edges.tolist())
    mapping_path = DATA/f"chain-{'steel' if backing=='stainless316' else 'copper'}-2025.json"
    mappings = json.loads(mapping_path.read_text())['rawReactionMappings']
    library = openmc.data.DataLibrary.from_xml(XS)
    reactions = []
    initial_densities = {cell.name: cell.fill.get_nuclide_atom_densities()
        for cell in model.geometry.get_all_cells().values() if cell.name in ('film', 'backing')}
    for cell in model.geometry.get_all_cells().values():
        if cell.name not in ('film', 'backing'):
            continue
        for nuclide, density in cell.fill.get_nuclide_atom_densities().items():
            path = Path(library.get_by_material(nuclide, 'neutron')['path'])
            data = read_cross_sections(path)
            available = {mt for mt, r in data.reactions.items() if not r.redundant}
            channels = {name: sorted({row['mt'] for row in rows}&available) for name, rows in mappings.get(nuclide, {}).items()}
            mts = sorted({mt for values in channels.values() for mt in values}|({16, 102, 5, 4}&available))
            if not mts:
                continue
            tally = openmc.Tally(name=f'reactions {cell.name} {nuclide}')
            tally.filters = [mesh_filter, openmc.CellFilter([cell]), openmc.ParticleFilter(['neutron'])]
            tally.nuclides, tally.scores, tally.estimator = [nuclide], [str(mt) for mt in mts], 'tracklength'
            model.tallies.append(tally)
            reactions.append(dict(cell=cell.name, nuclide=nuclide, densityAtomPerBarnCM=density, mts=mts, channels=channels))
    model.export_to_xml(folder)
    meta.update(angularEdges=EDGES.tolist(), sourceMoments=moments, energyGridsEV=energy_records, isotopeReactions=reactions, initialDensities=initial_densities)
    meta['inputs'] = {str(folder/f'{n}.xml'): sha(folder/f'{n}.xml') for n in ('geometry', 'materials', 'settings', 'tallies')}
    meta['dependencies'][str(mapping_path)] = sha(mapping_path)
    (folder/'input.json').write_text(json.dumps(meta, indent=2)+'\n')
    return meta


def extract(folder, meta):
    volumes = np.asarray(meta['volumesCM3']); factor = meta['sourceRateS']/volumes
    records, spectra = [], []
    with openmc.StatePoint(folder/f"statepoint.{meta['batches']}.h5") as state:
        for level, edges in enumerate(meta['energyGridsEV'], 1):
            tally = state.get_tally(name=f'activation spectrum {level}')
            fields = []
            for value in ('mean', 'std_dev'):
                data = tally.get_reshaped_data(value=value, expand_dims=True).reshape(2, 1, 32, 2, len(edges)-1)[:, 0].sum(axis=2)
                fields.append((data*factor[..., None]).reshape(64, -1).tolist())
            spectra.append(dict(energyEdgesEV=edges, flux=fields[0], fluxSE=fields[1]))
        for row in meta['isotopeReactions']:
            tally = state.get_tally(name=f"reactions {row['cell']} {row['nuclide']}")
            fields = []
            for value in ('mean', 'std_dev'):
                data = tally.get_reshaped_data(value=value, expand_dims=True).reshape(2, 1, 32, len(row['mts']))[:, 0]
                fields.append((data*factor[..., None]/(row['densityAtomPerBarnCM']*1e24)).reshape(64, -1).tolist())
            records.append(dict(**row, perAtomS=fields[0], perAtomSE=fields[1]))
    result = dict(backing=meta['backing'], seed=meta['seed'], depth=16, volumesCM3=volumes.reshape(-1).tolist(),
        rCM=meta['rCM'], zCM=meta['zCM'], spectra=spectra, isotopeReactions=records, initialDensities=meta['initialDensities'],
        qualified=False, appIntegrationAllowed=False, inputSHA256={str(folder/'input.json'): sha(folder/'input.json'),
        str(folder/'result.json'): sha(folder/'result.json'), str(Path(__file__)): sha(__file__)})
    (folder/'activation.json').write_text(json.dumps(result)+'\n')
    return result


def run(backing, seed, particles, batches, output):
    folder = Path(output).resolve()
    meta = setup(backing, seed, particles, batches, folder)
    environment = dict(os.environ, OPENMC_CROSS_SECTIONS=str(XS), OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1',
        FI_PROVIDER=os.environ.get('FI_PROVIDER', 'tcp;ofi_rxm'), FI_TCP_IFACE=os.environ.get('FI_TCP_IFACE', 'en0'))
    with (folder/'native.log').open('w') as log:
        subprocess.run([str(STACK/'cardinal/install/bin/openmc')], cwd=folder, env=environment, stdout=log, stderr=subprocess.STDOUT, check=True)
    summarize(folder, meta); extract(folder, meta)
    print(backing, seed, 'COMPLETE', flush=True)


if __name__ == '__main__':
    run(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5])

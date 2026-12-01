"""Sample the retained assembly target with cylindrical, cell-limited tallies."""
from concurrent.futures import ProcessPoolExecutor
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import time
import numpy as np
import openmc

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts/salamander'))
from activation_spectrum import energy_edges
from beam_target import STACK, XS
from radiation_accounting import sha

PARENT = ROOT/'output/graduate-study-losses-20261130/transport-v2'
SCORES = ['flux', 'absorption', '(n,gamma)', '(n,2n)']
FILES = ['geometry.xml', 'materials.xml', 'settings.xml', 'tallies.xml', 'transport.i', 'source.json']


def regions(beam_radius, target_radius, film, backing, depth):
    values = [beam_radius, target_radius, film, backing]
    if not np.isfinite(values).all() or min(values) <= 0 or beam_radius >= target_radius:
        raise ValueError('Require a positive beam footprint inside the target.')
    if depth not in (8, 16):
        raise ValueError('Use a declared depth resolution.')
    r = np.array([0., beam_radius, target_radius])*100
    z = np.r_[np.linspace(0, film, depth+1), film+np.linspace(0, backing, depth+1)[1:]]*100
    volumes = math.pi*np.diff(r*r)[:, None]*np.diff(z)[None, :]
    return r, z, volumes


def mesh_values(tally, depth, groups, scores, value):
    data = tally.get_reshaped_data(value=value, expand_dims=True)
    # Filters expand as radius, angle, depth, cell, energy (when present), particle.
    return data.reshape(2, 1, 2*depth, 2, groups, scores)[:, 0].sum(axis=2)


def verify(record):
    for name, digest in record.items():
        if sha(name) != digest:
            raise ValueError(f'Changed activation input: {name}')


def prepare(backing, depth, refinement, particles, seed, folder):
    parent = PARENT/f'{backing}-r4-z16-s101'
    inputs = {n: parent/('baseline' if n in ('source.json', 'transport.i') else '')/n for n in FILES+['assembly-input.json']}
    source = json.loads(inputs['source.json'].read_text())
    assembly = json.loads((parent/'assembly-input.json').read_text())
    model = openmc.Model.from_xml(*(parent/f'{n}.xml' for n in ('geometry', 'materials', 'settings', 'tallies')))
    cells = [c for c in model.geometry.get_all_cells().values() if c.name in ('film', 'backing')]
    if len(cells) != 2:
        raise ValueError('Require both actual target cells.')
    radius = assembly['targetRadiusM']
    for cell in cells:
        cylinders = [s for s in cell.region.get_surfaces().values() if isinstance(s, openmc.ZCylinder)]
        if len(cylinders) != 1 or not math.isclose(cylinders[0].r, radius*100, rel_tol=1e-12):
            raise ValueError('The declared target radius differs from its geometry.')
    r, z, volumes = regions(source['radiusM'], radius, source['target']['filmThicknessM'], source['target']['backingThicknessM'], depth)
    edges = energy_edges(source, refinement)
    mesh = openmc.CylindricalMesh(r_grid=r, phi_grid=[0., 2*math.pi], z_grid=z)
    target_filter = openmc.CellFilter(cells)
    model.tallies = openmc.Tallies()
    for name, filters, scores in [
        ('target spectrum', [openmc.MeshFilter(mesh), target_filter, openmc.EnergyFilter(edges)], ['flux']),
        ('target spectrum integral', [target_filter, openmc.EnergyFilter(edges)], ['flux']),
        ('target direct', [openmc.MeshFilter(mesh), target_filter], SCORES),
        ('target energy coverage', [target_filter, openmc.EnergyFilter([0., edges[0], edges[-1], 1e10])], ['flux'])]:
        tally = openmc.Tally(name=name)
        tally.filters = filters+[openmc.ParticleFilter(['neutron'])]
        tally.scores, tally.estimator = scores, 'tracklength'
        model.tallies.append(tally)
    model.settings.batches = 20
    model.settings.statepoint = {'batches': [20]}
    model.settings.particles, model.settings.seed = particles, seed
    folder.mkdir(exist_ok=False)
    model.export_to_xml(folder)
    for name in ('source.json', 'transport.i', 'assembly-input.json'):
        (folder/name).write_bytes(inputs[name].read_bytes())
    metadata = dict(backing=backing, depth=depth, energyRefinement=refinement, particlesPerBatch=particles,
        batches=20, seed=seed, rEdgesCM=r.tolist(), zEdgesCM=z.tolist(), volumesCM3=volumes.tolist(),
        energyEdgesEV=edges.tolist(), neutronRateS=source['result']['neutronRateS'], scores=SCORES,
        parentSHA256={str(p): sha(p) for p in inputs.values()},
        inputSHA256={str(folder/n): sha(folder/n) for n in FILES+['assembly-input.json']})
    (folder/'spectrum-input.json').write_text(json.dumps(metadata, indent=2)+'\n')
    return metadata


def summarize(folder, meta):
    verify(meta['inputSHA256']); verify(meta['parentSHA256'])
    depth, groups = meta['depth'], len(meta['energyEdgesEV'])-1
    volume = np.asarray(meta['volumesCM3'])
    rate = meta['neutronRateS']
    with openmc.StatePoint(folder/'statepoint.20.h5') as state:
        spectrum = state.get_tally(name='target spectrum')
        mean = mesh_values(spectrum, depth, groups, 1, 'mean')[..., 0]
        error = mesh_values(spectrum, depth, groups, 1, 'std_dev')[..., 0]
        integral = state.get_tally(name='target spectrum integral').mean.reshape(2, groups).sum(axis=0)
        mismatch = float(np.max(np.abs(mean.sum(axis=(0, 1))-integral)/np.maximum(np.abs(integral), 1e-20)))
        closure = bool(np.allclose(mean.sum(axis=(0, 1)), integral, rtol=1e-8, atol=1e-20))
        direct = state.get_tally(name='target direct')
        direct_mean = mesh_values(direct, depth, 1, len(SCORES), 'mean')[:, :, 0]
        direct_error = mesh_values(direct, depth, 1, len(SCORES), 'std_dev')[:, :, 0]
        coverage = state.get_tally(name='target energy coverage')
        coverage_mean = coverage.mean.reshape(2, 3).sum(axis=0)
        coverage_se = coverage.std_dev.reshape(2, 3).sum(axis=0)
    factor = rate/volume
    flux = mean*factor[:, :, None]
    flux_se = error*factor[:, :, None]
    if any(not np.isfinite(a).all() or np.any(a < 0) for a in (flux, flux_se, direct_mean, direct_error)):
        raise ValueError('Nonfinite or negative sampled response.')
    result = dict(**meta, qualified=False, appIntegrationAllowed=False,
        flux=flux.tolist(), fluxSE=flux_se.tolist(), emptyBins=(mean == 0).tolist(),
        direct=(direct_mean*factor[:, :, None]).tolist(), directSE=(direct_error*factor[:, :, None]).tolist(),
        spectrumIntegralPerSource=integral.tolist(), integralMaximumRelativeDifference=mismatch, integralPassed=closure,
        coveragePerSource=coverage_mean.tolist(), coverageConservativeSE=coverage_se.tolist(),
        sampledOutsideFraction=float((coverage_mean[0]+coverage_mean[2])/coverage_mean.sum()),
        emptyBinCount=int(np.count_nonzero(mean == 0)),
        statepointSHA256=sha(folder/'statepoint.20.h5'))
    (folder/'spectrum.json').write_text(json.dumps(result, separators=(',', ':'))+'\n')
    return result


def worker(task):
    backing, depth, refinement, particles, seed, output = task
    folder = Path(output)/f'{backing}-d{depth}-e{refinement}-s{seed}'
    started = time.monotonic()
    meta = prepare(backing, depth, refinement, particles, seed, folder)
    environment = dict(os.environ, OPENMC_CROSS_SECTIONS=str(XS), OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1')
    with (folder/'native.log').open('w') as log:
        subprocess.run([str(STACK/'cardinal/install/bin/openmc'), '-s', '1'], cwd=folder,
            env=environment, stdout=log, stderr=subprocess.STDOUT, check=True)
    result = summarize(folder, meta)
    record = dict(backing=backing, depth=depth, energyRefinement=refinement, seed=seed,
        result=str(folder/'spectrum.json'), resultSHA256=sha(folder/'spectrum.json'),
        elapsedS=time.monotonic()-started, integralPassed=result['integralPassed'], emptyBinCount=result['emptyBinCount'])
    print(backing, depth, seed, 'integral', result['integralPassed'], 'empty', result['emptyBinCount'], flush=True)
    return record


def main(output):
    output = Path(output).resolve()
    parent = json.loads((PARENT/'transport.json').read_text())
    if not parent.get('complete'):
        raise ValueError('Require the complete retained transport campaign.')
    verify(parent['dependencies'])
    for row in parent['runs']:
        folder = PARENT/f"{row['backing']}-r{row['rings']}-z{row['depth']}-s{row['seed']}"
        verify({str(folder/n): h for n, h in row['artifactSHA256'].items()})
    paths = [Path(__file__), ROOT/'scripts/salamander/activation_spectrum.py', PARENT/'transport.json',
        ROOT/'docs/requirements/studies/S-02-CURRENT-ACTIVATION-SPECTRA.md']
    identities = dict(parent['dependencies'])
    identities.update({str(p): sha(p) for p in paths})
    output.mkdir(exist_ok=False)
    result = dict(status='RUNNING', complete=False, qualified=False, appIntegrationAllowed=False, runs=[], dependencies=identities)
    path = output/'campaign.json'
    path.write_text(json.dumps(result, indent=2)+'\n')
    tasks = [(b, d, e, p, s, str(output)) for b in ('copper', 'stainless316')
        for d, e, p in ((8, 1, 25000), (16, 2, 50000)) for s in (101, 202)]
    with ProcessPoolExecutor(max_workers=2) as pool:
        for row in pool.map(worker, tasks):
            result['runs'].append(row)
            path.write_text(json.dumps(result, indent=2)+'\n')
    verify(identities)
    result.update(status='SAMPLED_NOT_QUALIFIED', complete=True)
    path.write_text(json.dumps(result, indent=2)+'\n')


if __name__ == '__main__':
    main(sys.argv[1])

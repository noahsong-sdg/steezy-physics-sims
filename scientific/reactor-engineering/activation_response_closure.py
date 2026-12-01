"""Continuous-energy reaction controls and moderated-neutron sampling."""
from copy import deepcopy
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import time
import numpy as np
import openmc
from current_activation_spectra import ROOT, PARENT, STACK, XS, SCORES, verify, sha
from stratified_activation_spectra import stratify
from activation_rates import read_cross_sections


def response_function(material, library, mt, cache):
    functions, paths = [], []
    for nuclide, density in material.get_nuclide_atom_densities().items():
        entry = library.get_by_material(nuclide, 'neutron')
        if entry is None:
            raise ValueError(f'Missing initial evaluation: {nuclide}')
        path = str(entry['path']); paths.append(path)
        if path not in cache:
            cache[path] = read_cross_sections(path)
        if mt in cache[path].reactions:
            function = next(iter(cache[path].reactions[mt].xs.values()))
            if any(i != 2 for i in function.interpolation):
                raise ValueError('Require linear reconstructed reaction data.')
            functions.append((density, function))
    if not functions:
        raise ValueError('No evaluated response for this control.')
    # Include adjacent zero knots so thresholds and end points do not acquire artificial tails.
    knots = np.unique(np.concatenate([np.array([0., 1e9])]+[
        np.r_[np.nextafter(f.x[0], 0.), f.x, np.nextafter(f.x[-1], np.inf)] for _, f in functions]))
    values = np.zeros(len(knots))
    for density, function in functions:
        supported = (knots >= function.x[0]) & (knots <= function.x[-1])
        values[supported] += density*function(knots[supported])
    if not np.isfinite(values).all() or np.any(values < 0):
        raise ValueError('Invalid macroscopic response.')
    return knots, values, paths


def windows():
    mesh = openmc.RegularMesh()
    mesh.dimension = [1, 1, 1]
    mesh.lower_left, mesh.upper_right = [-61., -61., -61.], [61., 61., 61.]
    return openmc.WeightWindows(mesh, lower_ww_bounds=[.02, .5], upper_ww_bounds=[.1, 1.5],
        energy_bounds=[0., 1e6, 1e9], survival_ratio=3., max_split=8, max_lower_bound_ratio=1e8)


def prepare(backing, depth, seed, particles, mode, directory, batches=40):
    if depth not in (16, 32) or mode not in ('analogue', 'angular', 'windows'):
        raise ValueError('Use a declared mesh and sampling mode.')
    if batches not in (40, 160, 320, 640) or particles <= 0:
        raise ValueError('Use a declared batch count and positive particle count.')
    openmc.reset_auto_ids()
    parent = PARENT/f'{backing}-r4-z16-s101'
    source_path = parent/'baseline/source.json'
    source = json.loads(source_path.read_text())
    assembly = json.loads((parent/'assembly-input.json').read_text())
    model = openmc.Model.from_xml(*(parent/f'{n}.xml' for n in ('geometry', 'materials', 'settings', 'tallies')))
    cells = {c.name: c for c in model.geometry.get_all_cells().values() if c.name in ('film', 'backing')}
    if set(cells) != {'film', 'backing'}:
        raise ValueError('Require actual target cells.')
    r = np.array([0., source['radiusM'], assembly['targetRadiusM']])*100
    film = source['target']['filmThicknessM']; backing_thickness = source['target']['backingThicknessM']
    z = np.r_[np.linspace(0., film, depth+1), film+np.linspace(0., backing_thickness, depth+1)[1:]]*100
    volumes = math.pi*np.diff(r*r)[:, None]*np.diff(z)[None, :]
    mesh = openmc.CylindricalMesh(r_grid=r, phi_grid=[0., 2*np.pi], z_grid=z)
    model.tallies = openmc.Tallies()
    direct = openmc.Tally(name='direct')
    direct.filters = [openmc.MeshFilter(mesh), openmc.CellFilter(list(cells.values())), openmc.ParticleFilter(['neutron'])]
    direct.scores, direct.estimator = SCORES, 'tracklength'
    model.tallies.append(direct)
    library = openmc.data.DataLibrary.from_xml(XS)
    cache, dependencies, response_records = {}, [], []
    for name, cell in cells.items():
        for mt, score in ((102, '(n,gamma)'), (16, '(n,2n)')):
            knots, values, used = response_function(cell.fill, library, mt, cache)
            tally = openmc.Tally(name=f'{name} {score} response')
            tally.filters = [openmc.MeshFilter(mesh), openmc.CellFilter([cell]),
                openmc.ParticleFilter(['neutron']), openmc.EnergyFunctionFilter(knots, values)]
            tally.scores, tally.estimator = ['flux'], 'tracklength'
            model.tallies.append(tally); dependencies += used
            response_records.append(dict(cell=name, mt=mt, knots=len(knots)))
    original_sources = deepcopy(model.settings.source)
    if mode != 'analogue':
        model.settings.source = stratify(model.settings.source)
        model.settings.uniform_source_sampling = True
    if mode == 'windows':
        model.settings.weight_windows = [windows()]
        model.settings.max_history_splits = 64
    model.settings.output = {'tallies': False}
    model.settings.batches, model.settings.particles, model.settings.seed = batches, particles, seed
    model.settings.statepoint = {'batches': [batches]}
    directory.mkdir(parents=True, exist_ok=False)
    model.export_to_xml(directory)
    meta = dict(backing=backing, depth=depth, seed=seed, particlesPerBatch=particles, batches=batches, mode=mode,
        rCM=r.tolist(), zCM=z.tolist(), volumesCM3=volumes.tolist(), sourceRateS=source['result']['neutronRateS'],
        responses=response_records, originalSourceCount=len(original_sources),
        sourceSHA256=sha(source_path), sourceSnapshotSHA256=sha(PARENT/f'{backing}-source.json'),
        inputs={str(directory/f'{n}.xml'): sha(directory/f'{n}.xml') for n in ('geometry', 'materials', 'settings', 'tallies')},
        dependencies={p: sha(p) for p in set(dependencies)})
    (directory/'input.json').write_text(json.dumps(meta, indent=2)+'\n')
    return meta


def summarize(directory, meta):
    verify(meta['inputs']); verify(meta['dependencies'])
    depth = meta['depth']; volumes = np.asarray(meta['volumesCM3'])
    factor = meta['sourceRateS']/volumes
    with openmc.StatePoint(directory/f"statepoint.{meta['batches']}.h5") as state:
        tally = state.get_tally(name='direct')
        def field(value):
            return tally.get_reshaped_data(value=value, expand_dims=True).reshape(2, 1, 2*depth, 2, 4)[:, 0].sum(axis=2)*factor[..., None]
        direct, errors = field('mean'), field('std_dev')
        responses = np.zeros((2, 2*depth, 2)); response_errors = responses.copy()
        for cell, selection in (('film', slice(0, depth)), ('backing', slice(depth, 2*depth))):
            for index, score in enumerate(('(n,gamma)', '(n,2n)')):
                response = state.get_tally(name=f'{cell} {score} response')
                for value, target in (('mean', responses), ('std_dev', response_errors)):
                    data = response.get_reshaped_data(value=value, expand_dims=True).reshape(2, 1, 2*depth)[:, 0]
                    target[:, selection, index] = data[:, selection]*factor[:, selection]
    relative = errors/np.maximum(direct, 1e-300)
    delta = np.abs(responses-direct[..., 2:4])
    scale = np.maximum(responses, direct[..., 2:4])
    allowance = .05*scale+5*(response_errors+errors[..., 2:4])
    result = dict(**meta, qualified=False, appIntegrationAllowed=False, direct=direct.tolist(), directSE=errors.tolist(),
        response=responses.tolist(), responseSE=response_errors.tolist(),
        maximumFluxRelativeSE=float(relative[..., 0].max()), maximumReactionRelativeSE=float(relative[..., 1:].max()),
        precisionPassed=bool(np.all(direct > 0) and np.all(relative[..., 0] < .05) and np.all(relative[..., 1:] < .10)),
        responsePassed=bool(np.all(delta <= allowance)), maximumResponseRelativeDifference=float(np.max(delta/np.maximum(scale, 1e-300))),
        rawSHA256=sha(directory/f"statepoint.{meta['batches']}.h5"))
    (directory/'result.json').write_text(json.dumps(result, indent=2)+'\n')
    return result


def run(backing, depth, seed, particles, mode, folder, batches=40):
    directory = Path(folder).resolve()
    started = time.monotonic()
    meta = prepare(backing, depth, seed, particles, mode, directory, batches)
    environment = dict(os.environ, OPENMC_CROSS_SECTIONS=str(XS), OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1')
    with (directory/'native.log').open('w') as log:
        subprocess.run([str(STACK/'cardinal/install/bin/openmc')], cwd=directory,
            env=environment, stdout=log, stderr=subprocess.STDOUT, check=True)
    result = summarize(directory, meta)
    print(backing, depth, seed, mode, 'seconds', time.monotonic()-started,
        'flux error', result['maximumFluxRelativeSE'], 'reaction error', result['maximumReactionRelativeSE'],
        'response difference', result['maximumResponseRelativeDifference'], flush=True)
    return result


if __name__ == '__main__':
    run(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6])

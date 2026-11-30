"""Cold assembly transport for the retained delivered source and both backings."""
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import time
import numpy as np
import openmc
from assembly import build
from beam_target import STACK, XS

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-study-losses-20261130/transport-v2'
EV_J = 1.602176634e-19


def digest(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def mesh_data(tally, value):
    data = tally.get_reshaped_data(value=value, expand_dims=True)
    # OpenMC expands cylindrical mesh filters in r, phi, z order.
    return data[:, 0].reshape(data.shape[0], data.shape[2], -1).sum(axis=-1)


def main():
    OUT.mkdir(exist_ok=False)
    summary = dict(qualified=False, appIntegrationAllowed=False, runs=[], dependencies={})
    dependencies = [Path(__file__), Path(__file__).with_name('assembly.py'),
        ROOT/'scripts/salamander/beam_target.py', ROOT/'scripts/salamander/export-source.ts',
        XS, STACK/'cardinal/install/bin/openmc']
    for backing in ['copper', 'stainless316']:
        frozen = ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2/frozen.json'
        snapshot = OUT/f'{backing}-source.json'
        if snapshot.exists():
            raise FileExistsError(snapshot)
        subprocess.run([str(ROOT/'node_modules/.bin/tsx'), str(ROOT/'scripts/salamander/export-source.ts'),
            str(snapshot), '400', str(frozen)], check=True, cwd=ROOT)
        source = json.loads(snapshot.read_text())
        retained = json.loads(frozen.read_text())
        if source['beam'] != retained['beam']:
            raise ValueError('Transport export changed the delivered beam.')
        dependencies += [frozen, snapshot]
        for rings, depth, particles in [(2, 8, 20000), (4, 16, 40000)]:
            for seed in [101, 202]:
                directory = OUT/f'{backing}-r{rings}-z{depth}-s{seed}'
                start = time.monotonic()
                build(snapshot, directory, backing, particles, seed)
                model = openmc.Model.from_xml(*(directory/f'{name}.xml' for name in ['geometry', 'materials', 'settings', 'tallies']))
                radius = source['radiusM']
                r = np.r_[radius*np.sqrt(np.arange(rings+1)/rings), .07]
                film = source['target']['filmThicknessM']
                z = np.r_[np.linspace(0, film, depth+1), film+source['target']['backingThicknessM']*np.linspace(0, 1, depth+1)[1:]]
                mesh = openmc.CylindricalMesh(r_grid=r*100, phi_grid=[0, 2*math.pi], z_grid=z*100)
                target_cells = [cell for cell in model.geometry.get_all_cells().values() if cell.name in ['film', 'backing']]
                if len(target_cells) != 2:
                    raise ValueError('The target cells changed.')
                for name, filters, estimator in [
                    ('target neutron field', [openmc.MeshFilter(mesh), openmc.ParticleFilter(['neutron']), openmc.CellFilter(target_cells)], 'tracklength'),
                    ('target other field', [openmc.MeshFilter(mesh), openmc.ParticleFilter(['photon', 'electron', 'positron']), openmc.CellFilter(target_cells)], 'collision'),
                    ('target neutron integral', [openmc.CellFilter(target_cells), openmc.ParticleFilter(['neutron'])], 'tracklength'),
                    ('target other total', [openmc.CellFilter(target_cells), openmc.ParticleFilter(['photon', 'electron', 'positron'])], 'collision')]:
                    tally = openmc.Tally(name=name)
                    tally.filters, tally.scores, tally.estimator = filters, ['heating'], estimator
                    model.tallies.append(tally)
                library = openmc.data.DataLibrary.from_xml(XS)
                for material in model.materials:
                    for nuclide in material.get_nuclides():
                        entry = library.get_by_material(nuclide)
                        if entry is not None:
                            path = Path(entry['path'])
                            if path not in dependencies: dependencies.append(path)
                model.export_to_xml(directory)
                environment = dict(os.environ, OPENMC_CROSS_SECTIONS=str(XS), OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1')
                with (directory/'native.log').open('w') as log:
                    subprocess.run([str(STACK/'cardinal/install/bin/openmc'), '-s', '1'], cwd=directory,
                        env=environment, stdout=log, stderr=subprocess.STDOUT, check=True)
                factor = source['result']['neutronRateS']*EV_J
                with openmc.StatePoint(directory/'statepoint.20.h5') as state:
                    result = dict(backing=backing, rings=rings, depth=depth, particles=particles, seed=seed,
                        rM=r.tolist(), zM=z.tolist(), elapsedS=time.monotonic()-start,
                        sourceRateS=source['result']['neutronRateS'], sourceSHA256=digest(snapshot))
                    for name, key in [('target neutron field', 'neutron'), ('target other field', 'other')]:
                        tally = state.get_tally(name=name)
                        result[key+'W'] = (mesh_data(tally, 'mean')*factor).tolist()
                        result[key+'SEW'] = (mesh_data(tally, 'std_dev')*factor).tolist()
                    other = state.get_tally(name='target other total')
                    result['otherTotalW'] = float(other.mean.sum())*factor
                    result['otherTotalConservativeSEW'] = float(other.std_dev.sum())*factor
                    result['neutronIntegralW'] = float(state.get_tally(name='target neutron integral').mean.sum())*factor
                (directory/'target-heat.json').write_text(json.dumps(result, indent=2)+'\n')
                arrays = [np.asarray(result[key]) for key in ['neutronW', 'neutronSEW', 'otherW', 'otherSEW']]
                if any(not np.isfinite(a).all() or (a < 0).any() for a in arrays):
                    raise ValueError('Target heating is nonfinite or negative; retain the failed result.')
                if not math.isclose(np.sum(arrays[0]), result['neutronIntegralW'], rel_tol=1e-8, abs_tol=1e-14):
                    raise ValueError('Neutron mesh and target integral disagree.')
                if not math.isclose(np.sum(arrays[2]), result['otherTotalW'], rel_tol=1e-8, abs_tol=1e-14):
                    raise ValueError('Target mesh and target-cell integrals disagree.')
                (directory/'target-heat.json').write_text(json.dumps(result, indent=2)+'\n')
                result['artifactSHA256'] = {p.name: digest(p) for p in directory.iterdir() if p.is_file()}
                summary['runs'].append(result)
                summary['dependencies'] = {str(p): digest(p) for p in dependencies}
                (OUT/'transport.json').write_text(json.dumps(summary, indent=2)+'\n')
                print(backing, rings, depth, seed, 'target W', float(np.sum(arrays[0]))+result['otherTotalW'], flush=True)
    if any(digest(path) != expected for path, expected in summary['dependencies'].items()):
        raise ValueError('Transport dependencies changed during the campaign.')
    summary['complete'] = True
    (OUT/'transport.json').write_text(json.dumps(summary, indent=2)+'\n')


if __name__ == '__main__':
    main()

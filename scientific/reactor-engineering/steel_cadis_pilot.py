"""Generate detector-flux importance; this is not a physical benchmark result."""
import argparse
import json
import os
from pathlib import Path
import openmc
import numpy as np
from official_fng import CELLS, sha
from published import XS
from steel_multigroup_balance import require_balanced_library


def isotropic_importance_sources(sources, edges=None):
    """Keep source strengths, locations and energies in the importance surrogate."""
    from copy import deepcopy
    result = deepcopy(sources)
    for source in result:
        source.angle = openmc.stats.Isotropic()
        if edges is not None:
            distribution = source.energy
            if not isinstance(distribution, openmc.stats.Tabular) or distribution.interpolation != 'linear-linear':
                raise ValueError('Expected the official linear-linear FNG energy spectrum.')
            probabilities = []
            for low, high in zip(edges[:-1], edges[1:]):
                low, high = max(low, distribution.x[0]), min(high, distribution.x[-1])
                points = np.unique(np.r_[low, distribution.x[(distribution.x > low) & (distribution.x < high)], high])
                probabilities.append(float(np.trapezoid(np.interp(points, distribution.x, distribution.p), points)) if high > low else 0.)
            probabilities = np.asarray(probabilities)
            source.energy = openmc.stats.Discrete((np.asarray(edges[:-1])+edges[1:])/2, probabilities/probabilities.sum())
    return result


def window_coverage(windows):
    bins = sum(w.lower_ww_bounds.size for w in windows)
    positive = sum(int(np.count_nonzero(np.isfinite(w.lower_ww_bounds) & (w.lower_ww_bounds > 0))) for w in windows)
    return dict(totalBins=bins, positiveBins=positive, usable=bool(positive))


def configure_importance_domain(model, mesh):
    """Use the six vacuum planes of the rectangular FNG domain, in cm."""
    planes = {'x-plane': [], 'y-plane': [], 'z-plane': []}
    for surface in model.geometry.get_all_surfaces().values():
        if surface.boundary_type == 'transmission':
            continue
        if surface.boundary_type != 'vacuum' or surface.type not in planes:
            raise ValueError('FNG importance requires six axis-aligned vacuum boundary planes.')
        planes[surface.type].append(float(surface.coefficients[surface.type[0]+'0']))
    if any(len(values) != 2 for values in planes.values()):
        raise ValueError('FNG importance requires two vacuum planes per axis.')
    lower = np.array([min(values) for values in planes.values()])
    upper = np.array([max(values) for values in planes.values()])
    if not np.all(np.isfinite([lower, upper])) or np.any(upper <= lower):
        raise ValueError('FNG boundary planes must define a finite positive volume.')
    mesh.lower_left = lower
    mesh.upper_right = upper
    model.settings.random_ray['ray_source'] = openmc.IndependentSource(
        space=openmc.stats.Box(lower, upper), angle=openmc.stats.Isotropic())
    model.settings.random_ray['source_region_meshes'] = [(mesh, [model.geometry.root_universe])]
    chord = float(np.linalg.norm(upper-lower))
    model.settings.random_ray['distance_inactive'] = chord
    model.settings.random_ray['distance_active'] = 5*chord
    return dict(lowerLeftCm=lower.tolist(), upperRightCm=upper.tolist(),
                inactiveDistanceCm=chord, activeDistanceCm=5*chord,
                sourceRegionMeshMatchesWeightWindows=True)


def run(source, output, rays=100000):
    source, output = Path(source).resolve(), Path(output).resolve()
    output.mkdir(parents=True, exist_ok=False)
    inputs = [source / name for name in ('geometry.xml', 'materials.xml', 'settings.xml')]
    manifest = dict(qualified=False, status='started', raysPerBatch=rays, target='deep group-1 neutron flux, not IRDFF reaction response',
                    importanceSource='Isotropic surrogate only; CE benchmark source must stay unchanged',
                    inputSHA256={str(p): sha(p) for p in inputs + [XS, Path(__file__).resolve(), Path(__file__).with_name('steel_multigroup_balance.py')]})
    record = output / 'pilot.json'
    record.write_text(json.dumps(manifest, indent=2) + '\n')
    model = openmc.Model.from_xml(geometry=inputs[0], materials=inputs[1], settings=inputs[2])
    model.settings.weight_windows = []
    model.settings.weight_windows_file = None
    model.settings.photon_transport = False
    model.settings.source = isotropic_importance_sources(model.settings.source, openmc.mgxs.GROUP_STRUCTURES['CASMO-70'])
    previous = Path.cwd()
    try:
        os.chdir(output)
        model.convert_to_multigroup(method='stochastic_slab', groups='CASMO-70',
                                    particles=2000, batches=30, inactive=10,
                                    mgxs_path=str(output / 'mgxs.h5'))
        manifest['multigroupBalance'] = require_balanced_library(output/'mgxs.h5')
        model.convert_to_random_ray()
        mesh = openmc.RegularMesh()
        mesh.lower_left = (-50, -4.3, -50)
        mesh.upper_right = (50, 130.76, 50)
        mesh.dimension = (10, 27, 10)
        manifest['integrationDomain'] = configure_importance_domain(model, mesh)
        tally = openmc.Tally(name='deep_detector_flux')
        tally.filters = [openmc.CellFilter(CELLS[1][8:]), openmc.EnergyFilter(openmc.mgxs.GROUP_STRUCTURES['CASMO-70'])]
        tally.scores = ['flux']
        model.tallies = openmc.Tallies([tally])
        model.settings.weight_window_generators = [openmc.WeightWindowGenerator(
            mesh, energy_bounds=openmc.mgxs.GROUP_STRUCTURES['CASMO-70'], method='fw_cadis', targets=[tally.id])]
        model.settings.batches = 30
        model.settings.inactive = 10
        model.settings.particles = rays
        model.settings.seed = 1801
        model.export_to_xml()
        model.run()
        coverage = window_coverage(openmc.WeightWindowsList.from_hdf5(output / 'weight_windows.h5'))
        manifest.update(status='complete' if coverage['usable'] else 'unusable', coverage=coverage,
                        weightWindowsSHA256=sha(output / 'weight_windows.h5'))
    except Exception as error:
        manifest.update(status='failed', error=str(error))
        raise
    finally:
        os.chdir(previous)
        record.write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source')
    parser.add_argument('output')
    parser.add_argument('--rays', type=int, default=100000)
    args = parser.parse_args()
    run(args.source, args.output, args.rays)

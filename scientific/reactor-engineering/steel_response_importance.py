"""Build a declared response-shaped CADIS surrogate from retained foil filters."""
import numpy as np
import openmc
from official_fng import CELLS
from steel_fast_importance import load_multigroup_model
from steel_multigroup_balance import require_balanced_library


def group_average(energy, response, edges, interpolation='linear-linear'):
    """Integrate the supplied piecewise-linear response; use zero outside it."""
    x, y, edges = map(lambda a: np.asarray(a, dtype=float), (energy, response, edges))
    if interpolation != 'linear-linear':
        raise ValueError('Only linear-linear response interpolation is supported.')
    if any(a.ndim != 1 or not np.all(np.isfinite(a)) for a in (x, y, edges)):
        raise ValueError('Supply finite one-dimensional arrays.')
    if len(x) < 2 or len(x) != len(y) or len(edges) < 2:
        raise ValueError('Invalid response or group dimensions.')
    if np.any(np.diff(x) <= 0) or np.any(np.diff(edges) <= 0) or min(x) < 0 or min(edges) < 0 or min(y) < 0:
        raise ValueError('Require increasing nonnegative energies and nonnegative response.')
    values = []
    for low, high in zip(edges[:-1], edges[1:]):
        left, right = max(low, x[0]), min(high, x[-1])
        if right <= left:
            values.append(0.)
            continue
        knots = np.r_[left, x[(x > left) & (x < right)], right]
        values.append(float(np.trapezoid(np.interp(knots, x, y), knots) / (high-low)))
    return np.asarray(values)


def configure(model_path, tally_path):
    model = load_multigroup_model(model_path)
    balance = require_balanced_library(model.materials.cross_sections)
    edges = np.asarray(openmc.mgxs.GROUP_STRUCTURES['CASMO-70'])
    tables = {}
    for tally in openmc.Tallies.from_xml(tally_path):
        if tally.name.endswith('_irdff_rr'):
            if tally.name in tables:
                raise ValueError('Duplicate response identity.')
            response = tally.find_filter(openmc.EnergyFunctionFilter)
            values = group_average(response.energy, response.y, edges, response.interpolation)
            if values.sum() <= 0:
                raise ValueError('Response has no positive group coefficient.')
            tables[tally.name] = values / values.sum()
    if set(tables) != {name+'_irdff_rr' for name in ['nb93', 'al27', 'ni58', 'au197']}:
        raise ValueError('Missing or unexpected foil responses.')
    shape = sum(tables.values()) / len(tables)
    cells = model.geometry.get_all_cells()
    for generator in model.settings.weight_window_generators:
        generator.targets = None
    model.settings.random_ray['adjoint'] = True
    model.settings.random_ray['adjoint_source'] = [
        openmc.IndependentSource(space=openmc.stats.Box((-50,-4.3,-50),(50,130.76,50)),
            angle=openmc.stats.Isotropic(), energy=openmc.stats.Discrete((edges[:-1]+edges[1:])/2, shape),
            strength=1., constraints={'domains': [cells[cell]]})
        for cell in CELLS[1][8:]]
    model.settings.particles = 5000
    model.settings.batches = 20
    model.settings.inactive = 10
    model.settings.seed = 2601
    return model, dict(groupEdgesEv=edges.tolist(), normalizedResponses={k:v.tolist() for k,v in tables.items()},
                       combinedShape=shape.tolist(), cells=CELLS[1][8:], multigroupBalance=balance,
                       normalization='Equal unit-sum foil shapes; not forward-response normalization')

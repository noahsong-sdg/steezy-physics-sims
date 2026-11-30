"""Continuous momentum and adaptive energy quadrature over event-resolved populations."""
import csv
import hashlib
import json
from pathlib import Path
import tempfile

import numpy as np
from scipy.integrate import quad_vec
from audit_condensed_film import trajectory, SHAPES

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-surface-ledgers-20261130'
HEADER = 'tau_s,adsorb_tau,desorb_tau,capacity,evap_tau,initial_film,steps,gas,bound,film,collected,omega,drive,drag,outlet,capture,mixing,surface,numerical,drive_l,drag_l,outlet_l,wall_l,atom_error,momentum_error,energy_error,numerical_fraction'.split(',')
CASES = tuple((tau, *shape) for tau in (.05, .5, 5.) for shape in SHAPES)
EXPECTED = {(*case, steps) for case in CASES for steps in (128, 512, 2048)}
FLOWS = HEADER[12:18]
EV = 1.602176634e-19
U = 1.5 * 1.380649e-23 * 500
I0 = (.0759 * 6 + .9241 * 7) * 1.66053906892e-27 * .0144 / 2
ES, EF = 2 * EV, EV
TORQUE = 2 * I0 * 8500


def load(path):
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Surface ledger campaign schema mismatch.')
        rows = {}
        for item in reader:
            row = {name: float(item[name]) for name in HEADER}
            if any(not np.isfinite(value) for value in row.values()):
                raise ValueError('Nonfinite campaign value.')
            key = tuple(row[name] for name in HEADER[:7])
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared campaign case.')
            if min(row[name] for name in ('gas', 'bound', 'film', 'collected', 'numerical')) < 0 or row['bound'] > row['capacity']:
                raise ValueError('Invalid inventory or dissipation.')
            rows[key] = row
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete campaign.')
    return rows


def reference(tau, shape, trace):
    a, d, capacity, evap, initial_film = shape
    final, events, segments = trace
    damping = 2 * tau + 1 + a

    def momentum(s):
        return TORQUE * tau * (-np.expm1(-damping * s)) / damping

    flows = np.zeros(6)
    quad_error = 0.
    for start, end, state, wet in segments:
        def integrand(s):
            gas, bound, film, collected = state(s)
            angular = momentum(s)
            speed = angular / (I0 * gas)
            kinetic = .5 * angular * speed
            to_sites = a * gas * (1 - bound / capacity) - d * bound
            to_film = a * gas * bound / capacity
            film_return = evap if wet else to_film
            return np.array([tau * TORQUE * speed, tau * 2 * angular * speed, U * gas + kinetic,
                             a * kinetic, .5 * I0 * speed**2 * (1 + d * bound + film_return),
                             (U + ES) * to_sites + (U + EF) * (to_film - film_return)])
        value, error = quad_vec(integrand, start, end, epsabs=1e-32, epsrel=1e-10)
        flows += value
        quad_error += error
    angular = momentum(5)
    speed = angular / (I0 * final[0])
    initial_energy = U - EF * initial_film
    final_energy = U * final[0] + .5 * angular * speed - ES * final[1] - EF * final[2]
    residual = final_energy - initial_energy - flows[0] - 5 * U + sum(flows[1:])
    scale = (6 + initial_film) * EV
    assert abs(residual) / scale < 1e-7 and quad_error / scale < 1e-7
    return speed, flows, abs(residual) / scale, quad_error / scale


def audit():
    rows = load(OUT / 'results.csv')
    rejected = []
    original = (OUT / 'results.csv').read_text().splitlines()
    with tempfile.TemporaryDirectory() as directory:
        for name, lines in {'duplicate': original + [original[1]], 'missing': original[:-1],
                            'stale_schema': ['tau_s,steps,gas,surface', '.5,2048,1,0']}.items():
            path = Path(directory) / (name + '.csv')
            path.write_text('\n'.join(lines) + '\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError('Invalid campaign accepted: ' + name)
    with (ROOT / 'output/graduate-condensed-film-20261130/results.csv').open() as stream:
        baseline = {tuple(float(row[name]) for name in HEADER[:7]): row for row in csv.DictReader(stream)}
    maximums = {'atom': 0., 'momentum': 0., 'energy': 0., 'numerical_fraction': 0.,
                'independent_speed': 0., 'time_speed': 0., 'independent_flow': 0., 'time_flow': 0.,
                'reference_flow': 0., 'reference_energy_residual': 0., 'quadrature_estimate': 0.}
    for key, row in rows.items():
        assert all(row[name] == float(baseline[key][name]) for name in ('gas', 'bound', 'film', 'collected'))
        available = 6 + row['initial_film']
        atom = abs(sum(row[name] for name in ('gas', 'bound', 'film', 'collected')) - available) / available
        angular = I0 * row['gas'] * row['omega']
        momentum = abs(angular - row['drive_l'] + row['drag_l'] + row['outlet_l'] + row['wall_l']) / sum(abs(row[name]) for name in ('drive_l', 'drag_l', 'outlet_l', 'wall_l'))
        initial_energy = U - EF * row['initial_film']
        final_energy = U * row['gas'] + .5 * angular * row['omega'] - ES * row['bound'] - EF * row['film']
        residual = final_energy - initial_energy - row['drive'] - 5 * U + sum(row[name] for name in (*FLOWS[1:], 'numerical'))
        scale = abs(initial_energy) + abs(final_energy) + 5 * U + sum(abs(row[name]) for name in (*FLOWS, 'numerical'))
        for name, value in (('atom', atom), ('momentum', momentum), ('energy', abs(residual) / scale)):
            maximums[name] = max(maximums[name], value, row[name + '_error'])
        if row['steps'] == 2048:
            maximums['numerical_fraction'] = max(maximums['numerical_fraction'], row['numerical'] / row['drive'])
    checks = []
    for shape in SHAPES:
        # Retain only one shape's dense trajectories at a time to limit analysis memory.
        coarse_trace = trajectory(*shape, 1e-10)
        fine_trace = trajectory(*shape, 1e-12)
        for tau in (.05, .5, 5.):
            case = (tau, *shape)
            fine = rows[(*case, 2048)]
            coarse = rows[(*case, 512)]
            speed, flow, residual, quad_error = reference(tau, shape, fine_trace)
            _, other_flow, _, _ = reference(tau, shape, coarse_trace)
            normalization = np.maximum((6 + shape[-1]) * EV, np.abs(flow))
            error = np.abs(np.array([fine[name] for name in FLOWS]) - flow) / normalization
            change = np.abs(np.array([coarse[name] - fine[name] for name in FLOWS])) / normalization
            ref_error = float(np.max(np.abs(flow - other_flow) / normalization))
            speed_error = abs(fine['omega'] - speed) / speed
            time_speed = abs(coarse['omega'] - fine['omega']) / speed
            for name, value in (('independent_speed', speed_error), ('time_speed', time_speed),
                                ('independent_flow', float(max(error))), ('time_flow', float(max(change))),
                                ('reference_flow', ref_error), ('reference_energy_residual', residual), ('quadrature_estimate', quad_error)):
                maximums[name] = max(maximums[name], value)
            checks.append({'case': case, 'relative_speed_error': speed_error, 'time_speed_error': time_speed,
                           'flow_errors': dict(zip(FLOWS, error.tolist())), 'flow_refinement': dict(zip(FLOWS, change.tolist()))})
    passed = all(maximums[name] < 1e-10 for name in ('atom', 'momentum', 'energy'))
    passed &= all(maximums[name] < .01 for name in ('numerical_fraction', 'independent_speed', 'time_speed'))
    passed &= all(maximums[name] < .005 for name in ('independent_flow', 'time_flow'))
    passed &= maximums['reference_flow'] < 1e-7
    paths = ['scientific/continuous-extraction/condensed_film.rs', 'scientific/continuous-extraction/surface_ledgers.rs',
             'scientific/continuous-extraction/audit_condensed_film.py', 'scientific/continuous-extraction/audit_surface_ledgers.py',
             'docs/requirements/studies/S-01-SURFACE-LEDGERS.md', 'output/graduate-surface-ledgers-20261130/results.csv',
             'output/graduate-condensed-film-20261130/results.csv']
    report = {'status': 'PASS' if passed else 'FAIL', 'rows': len(rows), 'maximums': maximums,
              'exact_particle_regressions': len(rows), 'rejected_inputs': rejected, 'checks': checks,
              'finest': [rows[(*case, 2048)] for case in CASES],
              'sha256': {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest() for path in paths},
              'scope': 'Uniform isothermal first-law and momentum reference; no local surface or device admission.'}
    (OUT / 'evidence.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({key: value for key, value in report.items() if key not in ('checks', 'finest', 'sha256')}, indent=2))
    assert passed, 'Declared surface momentum/energy gates failed; inspect retained evidence.json.'


if __name__ == '__main__':
    audit()

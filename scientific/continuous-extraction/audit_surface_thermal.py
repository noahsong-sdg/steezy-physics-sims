"""Independent total-energy integration along event-resolved surface populations."""
import csv
import hashlib
import json
from pathlib import Path
import tempfile

import numpy as np
from scipy.integrate import solve_ivp
from audit_condensed_film import trajectory, SHAPES
from audit_surface_ledgers import I0, ES, EF, EV, TORQUE

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-surface-thermal-20261130'
C = 1.5 * 1.380649e-23
HEADER = 'tau_s,adsorb_tau,desorb_tau,capacity,evap_tau,initial_film,heater_factor,steps,gas,bound,film,collected,omega,temperature,drive,drag,outlet,surface,cooling,numerical,feed,heater,mixing,atom_error,momentum_error,energy_error,numerical_fraction'.split(',')
CASES = tuple((tau, *shape, factor) for tau in (.05, .5, 5.) for shape in SHAPES for factor in (0., 1.))
EXPECTED = {(*case, steps) for case in CASES for steps in (128, 512, 2048)}
FLOWS = ('drive', 'drag', 'outlet', 'surface', 'cooling', 'feed', 'heater', 'mixing')


def load(path):
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Thermal campaign schema mismatch.')
        rows = {}
        for item in reader:
            row = {name: float(item[name]) for name in HEADER}
            if any(not np.isfinite(x) for x in row.values()):
                raise ValueError('Nonfinite campaign value.')
            key = tuple(row[name] for name in HEADER[:8])
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared campaign case.')
            if min(row[name] for name in ('gas', 'bound', 'film', 'collected', 'numerical')) < 0 or row['bound'] > row['capacity'] or row['temperature'] <= 0:
                raise ValueError('Invalid thermal state.')
            rows[key] = row
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete campaign.')
    return rows


def reference(tau, shape, factor, trace, tolerance):
    a, d, capacity, evap, initial_film = shape
    final, _, segments = trace
    damping = 2 * tau + 1 + a
    def momentum(s):
        return TORQUE * tau * (-np.expm1(-damping * s)) / damping
    initial_energy = C * 500 - EF * initial_film
    values = np.zeros(9)
    values[0] = initial_energy / EV
    for start, end, population, wet in segments:
        if end == start:
            continue
        def rhs(s, y):
            gas, bound, film, _ = population(s)
            angular = momentum(s)
            speed = angular / (I0 * gas)
            kinetic = .5 * angular * speed
            temperature = (y[0] * EV - kinetic + ES * bound + EF * film) / (C * gas)
            bound_rate = a * gas * (1 - bound / capacity) - d * bound
            arrival = a * gas * bound / capacity
            release = evap if wet else arrival
            returned = d * bound + release
            flow = np.array([tau * TORQUE * speed, tau * 2 * angular * speed,
                             C * temperature * gas + kinetic,
                             C * temperature * a * gas - C * 500 * returned
                             + ES * bound_rate + EF * (arrival - release) + a * kinetic,
                             tau * C / 2 * (temperature - 500), C * 500,
                             tau * factor * C * 50, .5 * I0 * speed**2 * (1 + returned)])
            change = flow[0] - sum(flow[1:5]) + flow[5] + flow[6]
            return np.r_[change, flow] / EV
        solution = solve_ivp(rhs, (start, end), values, method='Radau', rtol=tolerance, atol=tolerance / 100)
        assert solution.success, solution.message
        values = solution.y[:, -1]
    angular = momentum(5)
    kinetic = .5 * angular**2 / (I0 * final[0])
    temperature = (values[0] * EV - kinetic + ES * final[1] + EF * final[2]) / (C * final[0])
    flows = values[1:] * EV
    residual = values[0] * EV - initial_energy - flows[0] + sum(flows[1:5]) - flows[5] - flows[6]
    assert temperature > 0 and abs(residual) / ((6 + initial_film) * EV) < 1e-7
    return temperature, flows


def audit():
    rows = load(OUT / 'results.csv')
    original = (OUT / 'results.csv').read_text().splitlines()
    rejected = []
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
    with (ROOT / 'output/graduate-surface-ledgers-20261130/results.csv').open() as stream:
        prior = {tuple(float(row[name]) for name in HEADER[:6]) + (float(row['steps']),): row for row in csv.DictReader(stream)}
    maxima = {name: 0. for name in ('atom', 'momentum', 'energy', 'temperature', 'time_temperature', 'flow', 'time_flow', 'reference_temperature', 'reference_flow', 'numerical_fraction')}
    for key, row in rows.items():
        old = prior[(*key[:6], key[-1])]
        assert all(row[name] == float(old[name]) for name in ('gas', 'bound', 'film', 'collected', 'omega'))
        angular = I0 * row['gas'] * row['omega']
        initial = C * 500 - EF * row['initial_film']
        final = C * row['gas'] * row['temperature'] + .5 * angular * row['omega'] - ES * row['bound'] - EF * row['film']
        residual = final - initial - row['drive'] + sum(row[name] for name in ('drag', 'outlet', 'surface', 'cooling', 'numerical')) - row['feed'] - row['heater']
        scale = abs(initial) + abs(final) + sum(abs(row[name]) for name in (*FLOWS[:-1], 'numerical'))
        atoms = abs(sum(row[name] for name in ('gas', 'bound', 'film', 'collected')) - 6 - row['initial_film']) / (6 + row['initial_film'])
        for name, value in (('atom', atoms), ('energy', abs(residual) / scale), ('momentum', row['momentum_error'])):
            maxima[name] = max(maxima[name], value, row[name + '_error'])
        if key[-1] == 2048:
            maxima['numerical_fraction'] = max(maxima['numerical_fraction'], row['numerical'] / row['drive'])
    checks = []
    for shape in SHAPES:
        coarse_trace = trajectory(*shape, 1e-10)
        fine_trace = trajectory(*shape, 1e-12)
        for tau in (.05, .5, 5.):
            for factor in (0., 1.):
                case = (tau, *shape, factor)
                fine, coarse = rows[(*case, 2048)], rows[(*case, 512)]
                temperature, flows = reference(tau, shape, factor, fine_trace, 1e-12)
                other_temperature, other_flows = reference(tau, shape, factor, coarse_trace, 1e-10)
                scale = np.maximum((6 + shape[-1]) * EV, np.abs(flows))
                errors = np.abs(np.array([fine[name] for name in FLOWS]) - flows) / scale
                changes = np.abs(np.array([coarse[name] - fine[name] for name in FLOWS])) / scale
                metrics = {'temperature': abs(fine['temperature'] - temperature) / temperature,
                           'time_temperature': abs(coarse['temperature'] - fine['temperature']) / temperature,
                           'flow': float(max(errors)), 'time_flow': float(max(changes)),
                           'reference_temperature': abs(other_temperature - temperature) / temperature,
                           'reference_flow': float(max(np.abs(other_flows - flows) / scale))}
                for name, value in metrics.items():
                    maxima[name] = max(maxima[name], value)
                checks.append({'case': case, 'reference_temperature': temperature, 'metrics': metrics,
                               'flow_errors': dict(zip(FLOWS, errors.tolist())), 'flow_refinement': dict(zip(FLOWS, changes.tolist()))})
        print('Completed shape', shape, flush=True)
    budgets = {name: 1e-10 for name in ('atom', 'momentum', 'energy')}
    budgets.update({name: .01 for name in ('temperature', 'time_temperature', 'numerical_fraction')})
    budgets.update(flow=.005, time_flow=.005, reference_temperature=1e-6, reference_flow=1e-7)
    passed = all(maxima[name] < budget for name, budget in budgets.items())
    paths = ['scientific/continuous-extraction/surface_thermal.rs', 'scientific/continuous-extraction/audit_surface_thermal.py',
             'scientific/continuous-extraction/surface_ledgers.rs', 'scientific/continuous-extraction/audit_condensed_film.py',
             'docs/requirements/studies/S-01-SURFACE-THERMAL.md', 'output/graduate-surface-thermal-20261130/results.csv',
             'output/graduate-surface-ledgers-20261130/results.csv']
    report = {'status': 'PASS' if passed else 'FAIL', 'rows': len(rows), 'maximums': maxima, 'budgets': budgets,
              'rejected_inputs': rejected, 'exact_particle_speed_regressions': len(rows), 'checks': checks,
              'sha256': {p: hashlib.sha256((ROOT / p).read_bytes()).hexdigest() for p in paths},
              'scope': 'Conditional uniform thermal surface reference; no physical material or device admission.'}
    (OUT / 'evidence.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({k: v for k, v in report.items() if k not in ('checks', 'sha256')}, indent=2))
    assert passed, 'Declared thermal gates failed; inspect retained evidence.json.'


if __name__ == '__main__':
    audit()

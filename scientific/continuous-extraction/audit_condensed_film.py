"""Event-driven continuous reference for bound sites and a finite condensed film."""
import csv
import hashlib
import itertools
import json
from pathlib import Path
import tempfile

import numpy as np
from scipy.integrate import solve_ivp

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-condensed-film-20261130'
HEADER = 'tau_s,adsorb_tau,desorb_tau,capacity,evap_tau,initial_film,steps,gas,bound,film,collected,balance'.split(',')
SHAPES = tuple(itertools.product((1., 100.), (0., 1.), (.01, 1.), (0., 1., 100.), (0., 1.)))
CASES = tuple((tau, *shape) for tau in (.05, .5, 5.) for shape in SHAPES)
EXPECTED = {(*case, steps) for case in CASES for steps in (128, 512, 2048)}


def load(path):
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Condensed-film campaign schema mismatch.')
        rows = {}
        for item in reader:
            row = {name: float(item[name]) for name in HEADER}
            if any(not np.isfinite(value) or value < 0 for value in row.values()):
                raise ValueError('Invalid campaign value.')
            key = tuple(row[name] for name in HEADER[:7])
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared campaign case.')
            if row['bound'] > row['capacity']:
                raise ValueError('Bound inventory exceeds capacity.')
            rows[key] = row
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete campaign.')
    return rows


def trajectory(a, d, capacity, evap, initial_film, tolerance):
    state = np.array([1., 0., initial_film, 0.])
    time = 0.
    wet = initial_film > 0 or evap == 0
    events = []
    segments = []
    for _ in range(12):
        def rhs(t, y):
            gas, bound, film, collected = y
            to_sites = a * gas * (1 - bound / capacity) - d * bound
            to_film = a * gas * bound / capacity
            film_change = to_film - evap if wet else 0.
            return [1 - gas - to_sites - film_change, to_sites, film_change, gas]

        def transition(t, y):
            return y[2] if wet else a * y[0] * y[1] / capacity - evap

        transition.terminal = True
        transition.direction = -1 if wet else 1
        solution = solve_ivp(rhs, (time, 5), state, method='Radau', rtol=tolerance,
                             atol=tolerance / 100, events=transition, dense_output=True)
        assert solution.success, solution.message
        sample_times = np.linspace(time, solution.t[-1], 101)
        samples = solution.sol(sample_times)
        assert np.min(samples) >= -1e-9
        assert np.max(samples[1]) <= capacity + 1e-9
        assert np.max(np.abs(samples.sum(axis=0) - (1 + initial_film + sample_times))) < 1e-8
        segments.append((time, float(solution.t[-1]), solution.sol, wet))
        state = solution.y[:, -1]
        if solution.status != 1:
            return state, events, segments
        next_time = float(solution.t_events[0][0])
        assert next_time > time or time == 0, ('Repeated zero-length event.', a, d, capacity, evap, initial_film, wet, events, state.tolist())
        events.append({'time_over_tau': next_time, 'transition': 'depletion' if wet else 'growth'})
        if next_time == 5:
            return state, events, segments
        derivative = np.array(rhs(next_time, state))
        if np.all(derivative[:3] == 0):
            # At an exact autonomous equilibrium, only the collection accumulator changes.
            start = state.copy()
            def stationary(t, start=start, derivative=derivative, origin=next_time):
                return start + (t-origin)*derivative
            segments.append((next_time, 5., stationary, wet))
            state[3] += (5 - next_time) * derivative[3]
            events.append({'time_over_tau': next_time, 'transition': 'stationary_finish'})
            return state, events, segments
        # At a located phase boundary, film is exactly zero. No trajectory is clipped after a step.
        state[2] = 0.
        time = next_time
        wet = not wet
    raise AssertionError('Too many dry/wet transitions.')


def continuous(a, d, capacity, evap, initial_film, tolerance):
    state, events, _ = trajectory(a, d, capacity, evap, initial_film, tolerance)
    return state, events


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
    references = {}
    max_reference_error = 0.
    transitions = []
    for shape in SHAPES:
        coarse, _ = continuous(*shape, 1e-10)
        fine, events = continuous(*shape, 1e-12)
        scale = 6 + shape[-1]
        max_reference_error = max(max_reference_error, float(np.max(np.abs(coarse - fine)) / scale))
        references[shape] = fine
        transitions.append({'adsorb_tau': shape[0], 'desorb_tau': shape[1], 'capacity': shape[2],
                            'evap_tau': shape[3], 'initial_film': shape[4], 'events': events})
    # Regression: an exact dry/wet stationary state must not restart a zero-length event.
    stationary = references[100., 0., 1., 100., 1.]
    assert np.max(np.abs(stationary - np.array([1., 1., 0., 5.]))) < 1e-10
    with (ROOT / 'output/graduate-finite-sites-20261130/results.csv').open() as stream:
        prior = {(float(row['tau_s']), float(row['adsorb_tau']), float(row['desorb_tau']), float(row['capacity']), int(row['steps'])): row for row in csv.DictReader(stream)}
    dry_regressions = 0
    for case in CASES:
        if case[4] == 100 and case[5] == 0:
            for steps in (128, 512, 2048):
                row = rows[(*case, steps)]
                old = prior[*case[:4], steps]
                assert row['film'] == 0
                for name, old_name in (('gas', 'gas'), ('bound', 'surface'), ('collected', 'collected')):
                    assert row[name] == float(old[old_name])
                dry_regressions += 1
    max_balance = max_independent = max_refinement = 0.
    checks = []
    for case in CASES:
        fine = rows[(*case, 2048)]
        coarse = rows[(*case, 512)]
        scale = 6 + case[-1]
        values = np.array([fine[name] for name in ('gas', 'bound', 'film', 'collected')])
        error = float(np.max(np.abs(values - references[case[1:]])) / scale)
        change = max(abs(fine[name] - coarse[name]) / scale for name in ('gas', 'bound', 'film', 'collected'))
        max_independent = max(max_independent, error)
        max_refinement = max(max_refinement, change)
        checks.append({'case': case, 'finest_independent_error': error, 'last_refinement': change})
    for row in rows.values():
        available = 6 + row['initial_film']
        balance = abs(sum(row[name] for name in ('gas', 'bound', 'film', 'collected')) - available) / available
        max_balance = max(max_balance, balance, row['balance'])
    passed = max_balance < 1e-10 and max_reference_error < 1e-7 and max_independent < .005 and max_refinement < .005
    paths = ['scientific/continuous-extraction/condensed_film.rs', 'scientific/continuous-extraction/audit_condensed_film.py',
             'docs/requirements/studies/S-01-CONDENSED-FILM.md', 'output/graduate-condensed-film-20261130/results.csv',
             'output/graduate-finite-sites-20261130/results.csv']
    report = {'status': 'PASS' if passed else 'FAIL', 'rows': len(rows), 'max_balance': max_balance,
              'reference_tolerance_difference': max_reference_error, 'max_finest_independent_error': max_independent,
              'max_last_refinement': max_refinement, 'rejected_inputs': rejected,
              'stationary_event_regression': 'PASS', 'exact_dry_site_regressions': dry_regressions,
              'transitions': transitions, 'checks': checks, 'finest': [rows[(*case, 2048)] for case in CASES],
              'sha256': {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest() for path in paths},
              'scope': 'Conditional uniform isothermal site/film account; no physical surface or device admission.'}
    (OUT / 'evidence.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({key: value for key, value in report.items() if key not in ('transitions', 'checks', 'finest', 'sha256')}, indent=2))
    assert passed, 'Declared condensed-film gates failed; inspect retained evidence.json.'


if __name__ == '__main__':
    audit()

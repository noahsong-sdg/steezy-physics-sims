"""Independent continuous finite-site integration and campaign admission checks."""
import csv
import hashlib
import itertools
import json
from pathlib import Path
import tempfile

import numpy as np
from scipy.integrate import solve_ivp

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-finite-sites-20261130'
HEADER = 'tau_s,adsorb_tau,desorb_tau,capacity,steps,gas,surface,collected,balance'.split(',')
CASES = tuple(itertools.product((.05, .5, 5.), (0., 1., 100.), (0., 1.), (.01, 1., 100.)))
EXPECTED = {(*case, steps) for case in CASES for steps in (128, 512, 2048)}


def load(path):
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Finite-site campaign schema mismatch.')
        rows = {}
        for item in reader:
            row = {name: float(item[name]) for name in HEADER}
            if any(not np.isfinite(value) or value < 0 for value in row.values()):
                raise ValueError('Invalid campaign value.')
            key = tuple(row[name] for name in HEADER[:5])
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared campaign case.')
            if row['surface'] > row['capacity']:
                raise ValueError('Surface inventory exceeds capacity.')
            rows[key] = row
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete campaign.')
    return rows


def continuous(a, d, capacity, tolerance):
    def rhs(time, state):
        gas, surface, collected = state
        transfer = a * gas * (1 - surface / capacity) - d * surface
        return [1 - gas - transfer, transfer, gas]

    def jacobian(time, state):
        gas, surface, _ = state
        uptake = a * (1 - surface / capacity)
        release = a * gas / capacity + d
        return [[-1 - uptake, release, 0], [uptake, -release, 0], [1, 0, 0]]

    result = solve_ivp(rhs, (0, 5), [1., 0., 0.], method='Radau', jac=jacobian,
                       rtol=tolerance, atol=tolerance / 100, dense_output=True)
    assert result.success, result.message
    # Audit the continuous reference without clipping its sampled states.
    samples = result.sol(np.linspace(0, 5, 1001))
    assert np.min(samples) >= -1e-10
    assert np.max(samples[1]) <= capacity + 1e-10
    assert np.max(np.abs(samples.sum(axis=0) - (1 + np.linspace(0, 5, 1001)))) < 1e-9
    return result.y[:, -1]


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
    reference_error = 0.
    for a, d, capacity in itertools.product((0., 1., 100.), (0., 1.), (.01, 1., 100.)):
        coarse = continuous(a, d, capacity, 1e-10)
        fine = continuous(a, d, capacity, 1e-12)
        reference_error = max(reference_error, float(np.max(np.abs(coarse - fine)) / 6))
        references[a, d, capacity] = fine
    checks = []
    max_balance = max_independent = max_refinement = 0.
    refinement_passed = True
    for tau, a, d, capacity in CASES:
        reference = references[a, d, capacity]
        previous_error = None
        for steps in (128, 512, 2048):
            row = rows[tau, a, d, capacity, steps]
            values = np.array([row[name] for name in ('gas', 'surface', 'collected')])
            balance = abs(sum(values) - 6) / 6
            max_balance = max(max_balance, balance, row['balance'])
            error = float(np.max(np.abs(values - reference)) / 6)
            if previous_error is not None and error > previous_error + 1e-12:
                refinement_passed = False
            previous_error = error
        other = rows[tau, a, d, capacity, 512]
        change = max(abs(other[name] - row[name]) / 6 for name in ('gas', 'surface', 'collected'))
        max_independent = max(max_independent, error)
        max_refinement = max(max_refinement, change)
        checks.append({'tau_s': tau, 'adsorb_tau': a, 'desorb_tau': d, 'capacity': capacity,
                       'finest_independent_error': error, 'last_refinement': change})
    passed = max_balance < 1e-10 and reference_error < 1e-7 and max_independent < .005 and max_refinement < .005 and refinement_passed
    paths = ['scientific/continuous-extraction/finite_sites.rs', 'scientific/continuous-extraction/audit_finite_sites.py',
             'docs/requirements/studies/S-01-FINITE-SITES.md', 'output/graduate-finite-sites-20261130/results.csv']
    report = {'status': 'PASS' if passed else 'FAIL', 'rows': len(rows), 'max_balance': max_balance,
              'reference_tolerance_difference': reference_error, 'max_finest_independent_error': max_independent,
              'max_last_refinement': max_refinement, 'monotone_error_refinement': refinement_passed,
              'rejected_inputs': rejected, 'checks': checks,
              'finest': [rows[(*case, 2048)] for case in CASES],
              'sha256': {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest() for path in paths},
              'scope': 'Uniform isothermal finite substrate sites; no condensed film, material coefficients, or device validation.'}
    (OUT / 'evidence.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({key: value for key, value in report.items() if key not in ('checks', 'finest', 'sha256')}, indent=2))
    assert passed, 'Declared finite-site gates failed; inspect retained evidence.json.'


if __name__ == '__main__':
    audit()

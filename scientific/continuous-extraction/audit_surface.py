"""Independent matrix-exponential audit of the declared surface campaign."""
import csv
import hashlib
import itertools
import json
from pathlib import Path

import numpy as np
from scipy.linalg import expm

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-surface-inventory-20261129'
HEADER = ['tau_s', 'adsorb_tau', 'desorb_tau', 'steps', 'gas', 'surface', 'collected', 'balance']
KEYS = set(itertools.product((.05, .5, 5.), (0., .01, 1., 100.), (0., .01, 1., 100.), (128, 512, 2048)))


def load(path):
    with path.open() as source:
        reader = csv.DictReader(source)
        if reader.fieldnames != HEADER:
            raise ValueError('Surface campaign schema does not match this protocol.')
        rows = {}
        for row in reader:
            values = [float(row[name]) for name in HEADER]
            if not np.all(np.isfinite(values)) or min(values) < 0:
                raise ValueError('Nonfinite or negative campaign value.')
            tau, a, d, steps = values[:4]
            if steps != int(steps):
                raise ValueError('Step count is not an integer.')
            key = tau, a, d, int(steps)
            if key in rows or key not in KEYS:
                raise ValueError('Duplicate or undeclared campaign case.')
            rows[key] = np.array(values[4:])
    if set(rows) != KEYS:
        raise ValueError('Campaign is incomplete.')
    return rows


def audit():
    rows = load(OUT / 'results.csv')
    max_balance = max_independent = max_refinement = 0.
    fine = []
    for tau, a, d in itertools.product((.05, .5, 5.), (0., .01, 1., 100.), (0., .01, 1., 100.)):
        # Independent continuous solution in residence-time units, including collection and constant feed.
        operator = np.array([[-1-a, d, 0, 1], [a, -d, 0, 0], [1, 0, 0, 0], [0, 0, 0, 0.]])
        exact = (expm(5 * operator) @ np.array([1., 0., 0., 1.]))[:3]
        previous_error = None
        for steps in (128, 512, 2048):
            values = rows[tau, a, d, steps]
            balance = abs(sum(values[:3]) - 6) / 6
            max_balance = max(max_balance, balance, values[3])
            assert balance < 1e-10 and values[3] < 1e-10
            error = float(np.max(np.abs(values[:3] - exact)) / 6)
            if previous_error is not None:
                assert error <= previous_error + 1e-12
            previous_error = error
        refined = float(np.max(np.abs(rows[tau, a, d, 2048][:3] - rows[tau, a, d, 512][:3])) / 6)
        assert error < .005 and refined < .005
        max_independent = max(max_independent, error)
        max_refinement = max(max_refinement, refined)
        fine.append({'tau_s': tau, 'adsorb_tau': a, 'desorb_tau': d,
                     'gas': float(exact[0]), 'surface': float(exact[1]), 'collected': float(exact[2]),
                     'collected_vs_no_wall': float(exact[2] / 5)})
    # A prior thermal CSV cannot silently serve as a surface campaign.
    try:
        load(ROOT / 'output/graduate-open-thermal-20261129/results.csv')
    except ValueError:
        pass
    else:
        raise AssertionError('Old campaign schema was accepted.')
    paths = ['scientific/continuous-extraction/surface.rs',
             'scientific/continuous-extraction/audit_surface.py',
             'docs/requirements/studies/S-01-SURFACE-INVENTORY.md',
             'output/graduate-surface-inventory-20261129/results.csv']
    report = {'cases': len(rows), 'max_balance': max_balance,
              'max_finest_independent_error': max_independent, 'max_last_refinement': max_refinement,
              'schema_rejection': 'pass', 'continuous_reference': fine,
              'sha256': {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest() for path in paths},
              'scope': 'Numerical uniform isothermal sensitivity only; no physical surface admission.'}
    (OUT / 'audit.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({key: value for key, value in report.items() if key not in ('continuous_reference', 'sha256')}, indent=2))


if __name__ == '__main__':
    audit()

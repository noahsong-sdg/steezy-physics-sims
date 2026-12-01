"""Independent continuous radial/surface generator and resolution audit."""
import csv
import hashlib
import itertools
import json
import tempfile
from pathlib import Path

import numpy as np
from scipy.linalg import expm

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-radial-surface-20261129'
HEADER = 'tau_s,adsorb_tau,desorb_tau,cells,steps,gas_light,gas_heavy,surface_light,surface_heavy,product_light,product_heavy,tails_light,tails_heavy,instant_purity,integrated_purity,light_recovery,product_rate,balance'.split(',')
RESOLUTIONS = ((32, 2048), (64, 2048), (128, 512), (128, 1024), (128, 2048))
CASES = tuple(itertools.product((.05, .5, 5.), (0., 1., 100.), (0., 1.)))
EXPECTED = {(*case, *resolution) for case in CASES for resolution in RESOLUTIONS}
INVENTORIES = HEADER[5:13]
OBSERVABLES = HEADER[13:17]


def load(path):
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Radial surface campaign schema mismatch.')
        rows = {}
        for item in reader:
            row = {name: float(item[name]) for name in HEADER}
            if any(not np.isfinite(value) or value < 0 for value in row.values()):
                raise ValueError('Invalid campaign value.')
            key = tuple(row[name] for name in HEADER[:5])
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared campaign case.')
            rows[key] = row
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete campaign.')
    return rows


def independent(tau, a, d, cells=128):
    outputs = []
    for mass, fraction in ((6., .0759), (7., .9241)):
        beta = mass * 1.66053906892e-27 * 8500**2 * .12**2 / (2 * 1.380649e-23 * 500)
        jump = beta / cells
        outward = 4 * .02 / .12**2 * np.arange(1, cells) * cells * jump / (-np.expm1(-jump))
        inward = outward * np.exp(-jump)
        # State: radial cells, surface, accumulated product, accumulated tails, constant feed.
        operator = np.zeros((cells + 4, cells + 4))
        for face in range(cells - 1):
            operator[face, face] -= outward[face]
            operator[face + 1, face] += outward[face]
            operator[face, face + 1] += inward[face]
            operator[face + 1, face + 1] -= inward[face]
        for cell in range(cells):
            operator[cell, cell] -= 1 / tau
            operator[cell, -1] = fraction / (tau * cells)
            operator[cells + 1 if cell < cells // 2 else cells + 2, cell] = 1 / tau
        operator[cells - 1, cells - 1] -= cells * a / tau
        operator[cells, cells - 1] += cells * a / tau
        operator[cells - 1, cells] += d / tau
        operator[cells, cells] -= d / tau
        initial = np.zeros(cells + 4)
        initial[:cells] = fraction / cells
        initial[-1] = 1
        final = expm(operator * (5 * tau)) @ initial
        assert min(final) >= 0 and abs(sum(final[:-1]) - 6 * fraction) / (6 * fraction) < 1e-9
        outputs.append((sum(final[:cells]), final[cells], final[cells + 1], final[cells + 2], sum(final[:cells // 2]) / tau))
    light, heavy = outputs
    result = {name: value for name, value in zip(INVENTORIES, (light[0], heavy[0], light[1], heavy[1], light[2], heavy[2], light[3], heavy[3]))}
    result.update(instant_purity=light[4] / (light[4] + heavy[4]),
                  integrated_purity=light[2] / (light[2] + heavy[2]),
                  light_recovery=light[2] / (6 * .0759), product_rate=light[4] + heavy[4])
    return result


def compare(other, fine):
    inventory_error = {name: abs(other[name] - fine[name]) / (6 * (.0759 if name.endswith('light') else .9241)) for name in INVENTORIES}
    observable_error = {name: abs(other[name] - fine[name]) / fine[name] for name in OBSERVABLES}
    return {'inventory': inventory_error, 'observable': observable_error}


def audit():
    rows = load(OUT / 'results.csv')
    rejected = []
    original = (OUT / 'results.csv').read_text().splitlines()
    malformed = {'duplicate': original + [original[1]], 'missing': original[:-1],
                 'stale_schema': ['tau_s,cells,steps', '.5,128,2048']}
    with tempfile.TemporaryDirectory() as directory:
        for name, lines in malformed.items():
            path = Path(directory) / (name + '.csv')
            path.write_text('\n'.join(lines) + '\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError('Invalid campaign accepted: ' + name)
    with (ROOT / 'output/graduate-continuous-reference-20261129/results.csv').open() as stream:
        baseline = {(float(row['tau_s']), int(row['cells']), int(row['steps'])): row for row in csv.DictReader(stream)}
    for case in CASES:
        if case[1] == 0:
            for cells, steps in RESOLUTIONS:
                row = rows[(*case, cells, steps)]
                old = baseline[case[0], cells, steps]
                for name in ('product_light', 'product_heavy', 'tails_light', 'tails_heavy', 'instant_purity', 'integrated_purity', 'light_recovery'):
                    assert row[name] == float(old[name]), name
                assert row['gas_light'] == float(old['remaining_light'])
                assert row['gas_heavy'] == float(old['remaining_heavy'])
                assert row['surface_light'] == row['surface_heavy'] == 0
    checks = []
    for case in CASES:
        fine = rows[(*case, 128, 2048)]
        for kind, other in (('space', rows[(*case, 64, 2048)]),
                            ('time', rows[(*case, 128, 1024)]),
                            ('independent', independent(*case))):
            errors = compare(other, fine)
            checks.append({'tau_s': case[0], 'adsorb_tau': case[1], 'desorb_tau': case[2], 'kind': kind, **errors})
    max_balance = max(row['balance'] for row in rows.values())
    for row in rows.values():
        for isotope, fraction in (('light', .0759), ('heavy', .9241)):
            residual = abs(sum(row[part + '_' + isotope] for part in ('gas', 'surface', 'product', 'tails')) - 6 * fraction) / (6 * fraction)
            max_balance = max(max_balance, residual)
    assert max_balance < 1e-10
    assert (OUT / 'original-results.csv').read_bytes() == (ROOT / 'output/graduate-continuous-reference-20261129/results.csv').read_bytes()
    max_inventory = max(max(check['inventory'].values()) for check in checks)
    max_observable = max(max(check['observable'].values()) for check in checks)
    passed = max_inventory < .005 and max_observable < .01
    # Preserve failed checks before asserting the declared acceptance decision.
    paths = ['scientific/continuous-extraction/reference.rs', 'scientific/continuous-extraction/radial_surface.rs',
             'scientific/continuous-extraction/audit_radial_surface.py', 'docs/requirements/studies/S-01-RADIAL-SURFACE.md',
             'output/graduate-radial-surface-20261129/results.csv',
             'output/graduate-continuous-reference-20261129/results.csv']
    report = {'status': 'PASS' if passed else 'FAIL', 'rows': len(rows), 'max_balance': max_balance,
              'max_inventory_difference': max_inventory, 'max_observable_relative_difference': max_observable,
              'rejected_inputs': rejected, 'zero_wall_regression': 'exact', 'checks': checks, 'finest': [rows[(*case, 128, 2048)] for case in CASES],
              'sha256': {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest() for path in paths},
              'scope': 'Prescribed rotating isothermal neutral gas; conditional side-wall rates; no device validation.'}
    (OUT / 'evidence.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({key: value for key, value in report.items() if key not in ('checks', 'finest', 'sha256')}, indent=2))
    assert passed, 'Declared inventory or observable refinement criterion failed; inspect evidence.json.'


if __name__ == '__main__':
    audit()

"""Keep initial failures separate from the declared high-current follow-up."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
from audit_current_drive import HEADER, OUT, ROOT, derive

LEVELS = ((128,4096),(128,8192),(128,16384),(256,16384),(512,8192),(512,16384))


def load(path):
    expected = {(64., tau, 0., n, s) for tau, (n, s) in itertools.product((.5, 5.), LEVELS)}
    rows = {}
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Stale current-refinement schema.')
        for item in reader:
            if None in item or any(v is None for v in item.values()):
                raise ValueError('Invalid refinement row shape.')
            row = {k: float(v) for k, v in item.items()}
            key = tuple(row[k] for k in HEADER[:5])
            if key not in expected or key in rows or not all(math.isfinite(v) for v in row.values()):
                raise ValueError('Invalid or duplicate refinement row.')
            rows[key] = row
    if set(rows) != expected:
        raise ValueError('Incomplete current refinement.')
    return rows


def analyse(rows):
    fields = ['purity','recovery','product_kg_s','omega_rad_s','neutral_drive_w','slip_w']
    balances = [key for key, r in rows.items() if max(r[k] for k in
                ('species_error','momentum_error','energy_error')) >= 1e-10 or r['numerical_fraction'] >= .01]
    comparisons = []
    cases = []
    for tau in (.5, 5.):
        fine = rows[64., tau, 0., 512, 16384]
        demand = derive(fine)
        checks = []
        for dimension, n, s in [('space',256,16384),('time',512,8192)]:
            coarse = rows[64., tau, 0., n, s]
            errors = {k: abs(coarse[k]-fine[k])/abs(fine[k]) for k in fields}
            birth_change = abs(derive(coarse)['birth_w']-demand['birth_w'])
            passed = max(errors.values()) < .01 and birth_change < max(1e-12,.01*abs(demand['birth_w']))
            checks.append(passed)
            comparisons.append(dict(tau_s=tau,dimension=dimension,errors=errors,birth_change_w=birth_change,passed=passed))
        cases.append(dict(tau_s=tau, **{k:fine[k] for k in fields}, **demand,
                          numerically_passed=all(checks) and not any(key[1] == tau for key in balances), qualified=False))
    return dict(status='CURRENT_REFINEMENT_PASS' if not balances and all(c['passed'] for c in comparisons) else 'CURRENT_REFINEMENT_LIMIT',
                rows=len(rows),balance_failures=balances,comparisons=comparisons,cases=cases,
                qualified=False,app_integration_allowed=False)


def audit():
    receipt = json.loads((OUT/'refinement-run.json').read_text())
    if receipt['status'] != 'RUN_COMPLETE':
        raise ValueError('Incomplete native refinement.')
    for name,digest in receipt['sha256'].items():
        if hashlib.sha256((ROOT/name).read_bytes()).hexdigest() != digest:
            raise ValueError('Changed refinement dependency: '+name)
    result = analyse(load(OUT/'refinement.csv'))
    result['sha256'] = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in
                        (Path(__file__), Path(__file__).with_name('audit_current_drive.py'), OUT/'refinement-run.json', OUT/'refinement.csv')}
    (OUT/'refinement-evidence.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k != 'sha256'},indent=2))


if __name__ == '__main__':
    audit()

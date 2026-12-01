"""Audit the native current/product campaign without fitting its outputs."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-current-drive-20261130'
MULTIPLIERS = (.5, 1., 4., 16., 64.)
LEVELS = ((32, 2048), (64, 2048), (128, 512), (128, 1024), (128, 2048))
HEADER = ('current_multiplier,tau_s,wall_strength,cells,steps,purity,recovery,product_kg_s,'
          'wall_available_fraction,wall_light_fraction,omega_rad_s,neutral_drive_w,slip_w,ohmic_w,'
          'ion_floor_w_at_1s,max_slip_rad_s,bath_into_gas_w,wall_export_w,species_error,'
          'momentum_error,energy_error,numerical_fraction,remaining_inventory').split(',')
N0 = 10*math.pi*.12**2*.8/(1.380649e-23*500)
U = 1.66053906892e-27
G = .01/.99
CHI = 5.391719*1.602176634e-19
C = .5*(.12**2-.036**2)/2
TORQUE0 = N0*2*(.0759*6+.9241*7)*U*.12**2/2*8500
CURRENT0 = TORQUE0/C
RESISTANCE = math.log(1/.3)/(2*math.pi*.8)
KEY = HEADER[:5]


def load(path):
    expected = {(m, t, w, n, s) for m, t, w, (n, s) in
                itertools.product(MULTIPLIERS, (.5, 5.), (0., 1.), LEVELS)}
    rows = []
    seen = set()
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Stale current-drive schema.')
        for item in reader:
            if None in item or any(v is None for v in item.values()):
                raise ValueError('Invalid current-drive row shape.')
            row = {k: float(v) for k, v in item.items()}
            key = tuple(row[k] for k in KEY)
            if key not in expected or key in seen or not all(math.isfinite(v) for v in row.values()):
                raise ValueError('Invalid or duplicate current-drive result.')
            seen.add(key)
            rows.append(row)
    if seen != expected:
        raise ValueError('Incomplete current-drive campaign.')
    return rows


def derive(row):
    current = CURRENT0*row['current_multiplier']
    heat = current**2*RESISTANCE
    if not math.isclose(heat, row['ohmic_w'], rel_tol=1e-12, abs_tol=1e-14):
        raise ValueError('Independent current/resistance reconstruction failed.')
    growth = CHI*N0*G*(row['remaining_inventory']-1)/(5*row['tau_s'])
    birth = growth+row['ion_floor_w_at_1s']
    total = row['neutral_drive_w']+row['slip_w']+heat
    light_rate = row['product_kg_s']*row['purity']/(U*(7-row['purity']))
    if light_rate <= 0 or not 0 < row['purity'] < 1 or not 0 <= row['recovery'] <= 1:
        raise ValueError('Product is outside the declared domain.')
    return dict(current_a=current, torque_nm=current*C, birth_w=birth, growth_w=growth,
                necessary_lifetime_s=row['ion_floor_w_at_1s']/(heat-growth) if heat > growth else None,
                partial_input_w=total, equivalent_bulk_voltage_v=total/current,
                j_per_light_atom=total/light_rate,
                production_only_possible=birth >= 0, supply_not_excluded=0 <= birth <= heat,
                endpoint_beta_per_cell=7*U*row['omega_rad_s']**2*.12**2/(2*1.380649e-23*500*row['cells']))


def analyse(rows):
    index = {tuple(r[k] for k in KEY): r for r in rows}
    balance_failures = []
    for row in rows:
        derive(row)
        if max(row[k] for k in ('species_error', 'momentum_error', 'energy_error')) >= 1e-10 or row['numerical_fraction'] >= .01:
            balance_failures.append({k: row[k] for k in KEY})
    fields = ['purity', 'recovery', 'product_kg_s', 'omega_rad_s', 'neutral_drive_w', 'slip_w']
    comparisons = []
    cases = []
    for m, tau, wall in itertools.product(MULTIPLIERS, (.5, 5.), (0., 1.)):
        fine = index[m, tau, wall, 128, 2048]
        d = derive(fine)
        checks = []
        for dimension, level in [('space', (64, 2048)), ('time', (128, 1024))]:
            coarse = index[m, tau, wall, *level]
            errors = {k: abs(coarse[k]-fine[k])/abs(fine[k]) for k in fields}
            birth_change = abs(derive(coarse)['birth_w']-d['birth_w'])
            birth_pass = birth_change < max(1e-12, .01*abs(d['birth_w']))
            passed = max(errors.values()) < .01 and birth_pass
            checks.append(passed)
            comparisons.append(dict(multiplier=m, tau_s=tau, wall_strength=wall,
                                    dimension=dimension, errors=errors,
                                    birth_change_w=birth_change, passed=passed))
        case_balance = not any(r['current_multiplier'] == m and r['tau_s'] == tau and r['wall_strength'] == wall for r in balance_failures)
        cases.append(dict(**{k: fine[k] for k in KEY+fields}, **d,
                          wall_available_fraction=fine['wall_available_fraction'],
                          numerically_passed=all(checks) and case_balance,
                          qualified=False))
    return dict(status='CURRENT_DRIVE_NUMERICAL_PASS' if not balance_failures and all(c['passed'] for c in comparisons) else 'CURRENT_DRIVE_NUMERICAL_LIMIT',
                rows=len(rows), physical_cases=len(cases), balance_failures=balance_failures,
                refinement_passes=sum(c['passed'] for c in comparisons), refinement_comparisons=len(comparisons),
                comparisons=comparisons, cases=cases, qualified=False, app_integration_allowed=False,
                scope='Current changes torque and neutral product. Charge, temperature, conductivity, and losses remain prescribed.')


def audit():
    receipt = json.loads((OUT/'run.json').read_text())
    if receipt['status'] != 'RUN_COMPLETE' or not receipt['baseline_byte_identical']:
        raise ValueError('Native campaign is incomplete or changed the baseline.')
    for name, digest in receipt['sha256'].items():
        if hashlib.sha256((ROOT/name).read_bytes()).hexdigest() != digest:
            raise ValueError('Executed dependency changed: '+name)
    rows = load(OUT/'current.csv')
    with (OUT/'baseline.csv').open() as stream:
        old = {tuple(float(r[k]) for k in KEY[1:]): r for r in csv.DictReader(stream)}
    for row in rows:
        if row['current_multiplier'] == 1:
            original = old[tuple(row[k] for k in KEY[1:])]
            if any(row[k] != float(original[k]) for k in HEADER[5:]):
                raise ValueError('Unit-current control changed the retained result.')
    result = analyse(rows)
    result['sha256'] = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
                        for p in (Path(__file__), OUT/'run.json', OUT/'current.csv')}
    (OUT/'evidence.json').write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps({k: v for k, v in result.items() if k not in ('comparisons', 'cases', 'sha256')}, indent=2))


if __name__ == '__main__':
    audit()

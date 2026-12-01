"""Independently reconstruct the conditional power and product account."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
E, U, KB = 1.602176634e-19, 1.66053906892e-27, 1.380649e-23
LEVELS = [(32, 2048), (64, 4096), (128, 8192)]


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def load(path):
    with Path(path).open() as stream:
        reader = csv.DictReader(stream)
        required = {'current_multiplier', 'tau_s', 'ion_fraction', 'cells', 'steps', 'port_error'}
        if not required.issubset(reader.fieldnames or []):
            raise ValueError('Stale account schema.')
        rows = [{k: float(v) for k, v in r.items()} for r in reader]
    expected = set(itertools.product((1., 4.), (.5, 5.), (1e-6, 1e-4, .01), LEVELS))
    keys = [(r['current_multiplier'], r['tau_s'], r['ion_fraction'], (r['cells'], r['steps'])) for r in rows]
    if len(keys) != len(expected) or set(keys) != expected or any(not math.isfinite(v) for r in rows for v in r.values()):
        raise ValueError('Incomplete, duplicate, or nonfinite account.')
    return rows


def analyse(rows, stationary):
    te, cost = stationary['te_ev'], stationary['cost_ev']
    atoms = 10*math.pi*.12**2*.8/(KB*500)
    lambda_s = 2*math.sqrt(E*te/(7*U))/.8
    a = E*atoms*lambda_s*cost
    base_torque = 2*((.0759*6+.9241*7)*U*.12**2/2)*8500*atoms
    reconstructed = []
    for r in rows:
        torque = base_torque*r['current_multiplier']
        current = torque/(.5*(.12**2-.036**2)/2)
        q = current**2*math.log(1/.3)/(2*math.pi*.8)
        odds = r['ion_fraction']/(1-r['ion_fraction'])
        b = torque**2/(atoms*7*U*.12**2/2*1e4)
        pe, ps = a*odds, b/odds
        expected = dict(ohmic_w=q, electron_channel_w=pe, slip_w=ps,
            external_electron_w=max(0, pe-q), unused_electron_w=max(0, q-pe),
            total_input_w=r['neutral_work_w']+ps+max(q, pe),
            ionization_export_w=pe*5.391719/cost, electron_wall_w=pe*(1-5.391719/cost))
        for name, value in expected.items():
            if not math.isclose(r[name], value, rel_tol=1e-10, abs_tol=1e-12):
                raise ValueError(f'Independent reconstruction failed: {name}')
        if max(r[k] for k in ('species_error', 'momentum_error', 'energy_error', 'number_error', 'port_error')) >= 1e-9:
            raise ValueError('Conservation criterion failed.')
        if not 0 < r['purity'] < 1 or not 0 < r['recovery'] < 1 or r['product_kg_s'] <= 0:
            raise ValueError('Invalid product account.')
        optimum = max(math.sqrt(b/a), q/a)
        reconstructed.append(dict(**r, conditionalOptimumFraction=optimum/(1+optimum),
            conditionalMinimumInputW=r['neutral_work_w']+b/optimum+max(q, a*optimum),
            subluminal=r['slip_over_c'] < 1, smallSlipScreen=r['slip_over_thermal'] <= 1,
            physicalOperatingPoint=False))
    comparisons = []
    for mult, tau, fraction in itertools.product((1., 4.), (.5, 5.), (1e-6, 1e-4, .01)):
        selected = sorted((r for r in reconstructed if (r['current_multiplier'], r['tau_s'], r['ion_fraction']) == (mult, tau, fraction)), key=lambda r: r['cells'])
        errors = []
        for left, right in zip(selected, selected[1:]):
            errors.append(dict(purity=abs(left['purity']-right['purity']), recovery=abs(left['recovery']-right['recovery']),
                relativeThroughput=abs(left['product_kg_s']/right['product_kg_s']-1)))
        last = errors[-1]
        comparisons.append(dict(currentMultiplier=mult, residenceS=tau, ionFraction=fraction, errors=errors,
            passed=last['purity'] < .001 and last['recovery'] < .001 and last['relativeThroughput'] < .01))
    return dict(status='NUMERICAL_PASS' if all(r['passed'] for r in comparisons) else 'NUMERICAL_LIMIT',
        qualified=False, appIntegrationAllowed=False, rows=reconstructed, comparisons=comparisons)


if __name__ == '__main__':
    import sys
    folder = Path(sys.argv[1]).resolve()
    parent = ROOT/'output/graduate-stationary-compatibility-20261130'
    # Reuse the original independent audit, including every source identity.
    from audit_stationary_compatibility import audit
    checked = audit(parent)
    if json.dumps(checked, sort_keys=True) != json.dumps(json.loads((parent/'audit.json').read_text()), sort_keys=True):
        raise ValueError('Stationary audit changed.')
    stationary = next(r for r in checked['finest'] if tuple(r['case']) == (1., 1., 1., 7., 1.))
    result = analyse(load(folder/'separator.csv'), stationary)
    paths = [Path(__file__), Path(__file__).with_name('completion_accounts.rs'), folder/'separator.csv', parent/'audit.json']
    paths += [Path(__file__).with_name(n) for n in ('coupled.rs', 'reference.rs')]
    result['sha256'] = {str(p.relative_to(ROOT)): sha(p) for p in paths}
    output = Path(sys.argv[2]).resolve() if len(sys.argv) == 3 else folder/'separator-audit.json'
    with output.open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(result['status'], len(result['rows']), 'rows')

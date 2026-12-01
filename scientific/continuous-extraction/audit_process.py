"""Audit the conditional separator account and retained target decision evidence."""
import csv
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-process-studies-20261130'
N = 10 * math.pi * .12**2 * .8 / (1.380649e-23 * 500)
FIELDS = ['integrated_purity', 'available_light_recovery', 'average_product_kg_s',
          'endpoint_purity', 'endpoint_product_kg_s', 'average_drive_w',
          'average_bath_into_gas_w', 'account_j_per_collected_light_atom']
CASES = {'baseline', 'torque-half', 'torque-double', 'drag-half', 'drag-double',
         'diffusion-half', 'diffusion-double', 'temperature-400', 'temperature-600',
         'conductivity-half', 'conductivity-double'}
LEVELS = {(32, 2048), (64, 2048), (128, 512), (128, 1024), (128, 2048)}


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def read_rows(path):
    with path.open() as stream:
        rows = [{k: v if k == 'case' else float(v) for k, v in r.items()}
                for r in csv.DictReader(stream)]
    expected = {(name, tau, cells, steps) for name in CASES for tau in [.05, .5, 5.]
                for cells, steps in LEVELS}
    actual = [(r['case'], r['tau_s'], r['cells'], r['steps']) for r in rows]
    if len(actual) != len(expected) or set(actual) != expected:
        raise ValueError('Missing, duplicate, stale, or undeclared process rows.')
    if any(not math.isfinite(v) for r in rows for k, v in r.items() if k != 'case'):
        raise ValueError('Nonfinite process result.')
    return rows


def separator(rows):
    index = {(r['case'], r['tau_s'], int(r['cells']), int(r['steps'])): r for r in rows}
    checks = []
    for r in rows:
        checks.append(max(r[k] for k in ['species_error', 'momentum_error', 'energy_error']) < 1e-10)
        checks.append(r['numerical_fraction'] < .01)
        # Independent product definitions and species-weighted mass conversion.
        p = r['product_light_atoms'] + r['product_heavy_atoms']
        checks.append(abs(r['integrated_purity'] - r['product_light_atoms'] / p) < 1e-12)
        checks.append(abs(r['available_light_recovery'] - r['product_light_atoms'] / (6*N*.0759)) < 1e-12)
        mass_rate = 1.66053906892e-27 * (6*r['product_light_atoms'] + 7*r['product_heavy_atoms']) / r['duration_s']
        checks.append(math.isclose(r['average_product_kg_s'], mass_rate, rel_tol=1e-12))
        checks.append(math.isclose(r['account_j_per_collected_light_atom'],
            (r['average_drive_w']+r['ohmic_w'])*r['duration_s']/r['product_light_atoms'], rel_tol=1e-12))
        checks.append(abs(r['drive_angular_impulse']-r['outlet_angular_impulse']-
                          r['drag_angular_impulse']-r['final_angular_momentum']) < 1e-10 * abs(r['drive_angular_impulse']))
    refinement = []
    for name in sorted(CASES):
        for tau in [.05, .5, 5.]:
            fine = index[name, tau, 128, 2048]
            for dimension, coarse_key in [('space', (64, 2048)), ('time', (128, 1024))]:
                coarse = index[(name, tau, *coarse_key)]
                errors = {key: abs(coarse[key]-fine[key])/max(abs(fine[key]), 1e-30) for key in FIELDS}
                refinement.append(dict(case=name, tau=tau, dimension=dimension, errors=errors,
                                       passed=max(errors.values()) < .01))
    envelopes = []
    for tau in [.05, .5, 5.]:
        selected = [index[name, tau, 128, 2048] for name in CASES]
        envelopes.append(dict(tau=tau, ranges={key: [min(r[key] for r in selected),
            max(r[key] for r in selected)] for key in FIELDS}))
        base = index['baseline', tau, 128, 2048]
        for name, factor in [('conductivity-half', 2.), ('conductivity-double', .5)]:
            row = index[name, tau, 128, 2048]
            checks.append(math.isclose(row['ohmic_w'], factor*base['ohmic_w'], rel_tol=1e-12))
            checks.append(all(row[key] == base[key] for key in FIELDS if key != 'account_j_per_collected_light_atom'))
    return dict(checksPassed=all(checks), refinement=refinement, sensitivity=envelopes,
        baseline=[index['baseline', tau, 128, 2048] for tau in [.05, .5, 5.]])


def target():
    folder = ROOT / 'output/graduate-target-joint-20261129'
    campaign = json.loads((folder/'campaign.json').read_text())
    if campaign['status'] != 'complete' or not campaign['allSourceChecksPassed'] or not campaign['allJointChecksPassed']:
        raise ValueError('Target source or joint refinement is incomplete.')
    results = []
    identities = {str(folder/'campaign.json'): sha(folder/'campaign.json')}
    for backing in ['copper', 'stainless316']:
        record = next(r for r in campaign['jointCases'] if r['backing'] == backing and r['level'] == 2)
        case = folder/f'{backing}-joint-2'
        for name, key in [('thermal.json', 'thermalSHA256'), ('input.json', 'inputSHA256'), ('case.json', 'caseSHA256')]:
            path = case/name
            digest = sha(path)
            if digest != record[key]:
                raise ValueError(f'Changed retained target artifact: {path}')
            identities[str(path)] = digest
        frozen = json.loads((case/'frozen.json').read_text())
        source = json.loads((case/'input.json').read_text())
        actual_case = json.loads((case/'case.json').read_text())
        resolution_keys = {'radialCells', 'coolantCells', 'maxStepS', 'radialRefinement', 'timeRefinementS'}
        if source['source'] != frozen['beam'] or any(v != frozen['engineeringCase'][k] for k, v in actual_case.items() if k not in resolution_keys):
            raise ValueError('Frozen source or physical case disagrees with the verified target inputs.')
        audit = json.loads((case/'energy-audit.json').read_text())
        if audit['passed'] is not True:
            raise ValueError('Target energy audit failed.')
        for name in ['frozen.json', 'energy-audit.json']:
            identities[str(case/name)] = sha(case/name)
        inlet = frozen['engineeringCase']['coolant']['inletK']
        power = frozen['delivery']['deliveredChargedPowerW']
        area = frozen['beam']['beamAreaM2']
        rise = record['maximumK']-inlet
        results.append(dict(backing=backing, maximumK=record['maximumK'], inletK=inlet,
            jointHistoryDifferenceK=next(r['errorsK'][-1] for r in campaign['jointComparisons'] if r['backing']==backing),
            currentA=frozen['beam']['beamCurrentA'], deliveredChargedPowerW=power,
            unresolvedNeutralPowerW=frozen['delivery']['unresolvedNeutralPowerW'], footprintM2=area,
            frozenForcingTemperatureK=[inlet+.8*rise, inlet+1.2*rise],
            columnContactRiseK=power/area*1e-4,
            conditional500KScreenCurrentA=frozen['beam']['beamCurrentA']*(500-inlet)/rise,
            maximumAuditErrorJ=audit['maximumErrorJ']))
    return results, identities


def main():
    rows = read_rows(OUT/'separator.csv')
    s = separator(rows)
    targets, identities = target()
    for name in ['process.rs', 'coupled.rs', 'reference.rs', 'audit_process.py']:
        path = Path(__file__).with_name(name)
        identities[str(path)] = sha(path)
    identities[str(OUT/'separator.csv')] = sha(OUT/'separator.csv')
    passed = s['checksPassed'] and all(r['passed'] for r in s['refinement'])
    result = dict(numericalChecksPassed=passed, physicalQualified=False, appIntegrationAllowed=False,
        scope='Conditional neutral process account. Assumed input ranges are sensitivities, not confidence intervals. Target scaling holds forcing and coefficients fixed.',
        separator=s, target=targets, SHA256=identities)
    (OUT/'evidence.json').write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps(dict(passed=passed, rows=len(rows), refinementChecks=len(s['refinement']), targetCases=len(targets))))
    if not passed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()

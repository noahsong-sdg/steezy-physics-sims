"""Recompute the strict target gate from retained levels and input identities."""
import json
from pathlib import Path
import re
import numpy as np
from joint_operating import ROOT, compare
from joint_nuclear import TRANSPORT, validate_identities
from combined_delivered import sha

LEVELS = [(128, 64, .000390625), (256, 128, .0001953125)]


def check_checkpoint(folder):
    folder = Path(folder)
    checkpoint = json.loads((folder/'checkpoint.json').read_text())
    if (checkpoint['status'] != 'STOPPED_AT_LEVEL_CHECKPOINT'
            or checkpoint['campaignSHA256'] != sha(folder/'campaign.json')):
        raise ValueError('The continuation checkpoint changed.')
    record = json.loads((folder/'campaign.json').read_text())
    expected = {f"{r['backing']}-{r['name']}-{level['radialCells']}.json"
                for r in record['cases'] for level in r['levels']}
    actual = {p.name for p in folder.glob('*.json') if re.fullmatch(r'(copper|stainless316)-.+-\d+\.json', p.name)}
    if expected != actual:
        raise ValueError('An unrecorded or missing checkpoint level cannot be reused.')
    return {name: sha(folder/name) for name in expected}


def check_case(case, parent):
    for key in ('backing', 'name', 'contactM2KPerW', 'massFlowKgS', 'conductivityFactor'):
        if case[key] != parent[key]:
            raise ValueError('Strict input differs from the retained case.')
    levels = case['levels']
    if [(r['radialCells'], r['coolantCells'], r['maxStepS']) for r in levels] != LEVELS:
        raise ValueError('Missing or stale strict levels.')
    for row in levels:
        times, peaks = np.asarray(row['timesS']), np.asarray(row['peakK'])
        if (times.tolist() != parent['levels'][-1]['timesS'] or peaks.shape != times.shape
                or not np.isfinite(peaks).all() or np.any(peaks <= 0)):
            raise ValueError('Invalid strict thermal history.')
        energy, residual = row['depositedJ'], row['maximumResidualJ']
        if not np.isfinite([energy, residual]).all() or min(energy, residual) < 0:
            raise ValueError('Invalid strict energy ledger.')
        if row['energyPassed'] != (residual < 1e-5 * max(1, energy)):
            raise ValueError('Incorrect strict energy verdict.')
    difference = compare(*levels)
    passed = difference < .05 and all(r['energyPassed'] for r in levels)
    if case['finalDifferenceK'] != difference or case['numericalPassed'] != passed:
        raise ValueError('Incorrect strict refinement verdict.')
    return passed


def audit(folder):
    folder = Path(folder)
    record = json.loads((folder/'campaign.json').read_text())
    parent = json.loads((ROOT/'output/graduate-decision-closure-20261130/joint-target.json').read_text())
    primary = {(r['backing'], r['name']): r for r in parent['cases'] if not r.get('excluded')}
    keys = [(r['backing'], r['name']) for r in record['cases']]
    if len(keys) != 18 or set(keys) != set(primary):
        raise ValueError('Incomplete, duplicate, or undeclared strict cases.')
    if record['excluded'] != [r for r in parent['cases'] if r.get('excluded')]:
        raise ValueError('Strict exclusions differ from the input study.')
    required = {'output/graduate-decision-closure-20261130/joint-target.json'}
    required.update(str((folder/f"{r['backing']}-{r['name']}-{n}.json").relative_to(ROOT))
                    for r in record['cases'] for n, _, _ in LEVELS)
    if not required.issubset(record['sha256']):
        raise ValueError('Missing strict input or retained-level identity.')
    validate_identities(parent['SHA256'])
    validate_identities({str(ROOT/p): h for p, h in record['sha256'].items()})
    if 'continuedFrom' in record:
        for name, digest in check_checkpoint(ROOT/record['continuedFrom']).items():
            if sha(folder/name) != digest:
                raise ValueError('A reused checkpoint level changed.')
    verdicts = []
    for case in record['cases']:
        verdicts.append(check_case(case, primary[case['backing'], case['name']]))
        for level in case['levels']:
            path = folder/f"{case['backing']}-{case['name']}-{level['radialCells']}.json"
            if str(path.relative_to(ROOT)) not in record['sha256'] or json.loads(path.read_text()) != level:
                raise ValueError('Strict level differs from its retained artifact.')
            if level['numericalBackend'] != record['numericalBackend']:
                raise ValueError('Strict numerical backend changed.')
    expected = 'NUMERICAL_PASS' if all(verdicts) else 'NUMERICAL_LIMIT'
    if record['status'] != expected:
        raise ValueError('Incomplete or incorrect strict campaign status.')
    if record['qualified'] is not False or record['appIntegrationAllowed'] is not False:
        raise ValueError('Numerical refinement cannot establish physical admission.')
    return dict(verified=True, qualified=False, appIntegrationAllowed=False,
                status=expected, passedCases=sum(verdicts), excludedCases=8,
                maximumDifferenceK=max(r['finalDifferenceK'] for r in record['cases']),
                campaignSHA256=sha(folder/'campaign.json'), auditSourceSHA256=sha(__file__))


def compare_prompt(folder, bound_path):
    folder = Path(folder)
    summary = audit(folder)
    record = json.loads((folder/'campaign.json').read_text())
    bound = json.loads(Path(bound_path).read_text())
    validate_identities(bound['sha256'])
    if bound.get('qualified') is not False or bound.get('appIntegrationAllowed') is not False:
        raise ValueError('The prompt envelope cannot establish physical admission.')
    if len(bound['backings']) != 2 or {r['backing'] for r in bound['backings']} != {'copper', 'stainless316'}:
        raise ValueError('Missing or duplicate prompt backing bounds.')
    transport = json.loads((TRANSPORT/'transport.json').read_text())
    summary['backings'] = []
    for entry in bound['backings']:
        backing = entry['backing']
        source_path = ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2/input.json'
        if bound['sha256'][str(source_path)] != record['sha256'][str(source_path.relative_to(ROOT))]:
            raise ValueError('The prompt and strict sources differ.')
        source = json.loads(source_path.read_text())
        snapshot = json.loads((TRANSPORT/f'{backing}-source.json').read_text())
        fine = [r for r in transport['runs'] if r['backing'] == backing and r['rings'] == 4]
        field = (np.asarray(fine[0]['neutronW'])+fine[1]['neutronW'])/2
        field += 5*np.hypot(fine[0]['neutronSEW'], fine[1]['neutronSEW'])/2
        field += (fine[0]['otherTotalW']+fine[1]['otherTotalW'])/2
        field += 5*np.hypot(fine[0]['otherTotalConservativeSEW'], fine[1]['otherTotalConservativeSEW'])/2
        r, z = np.asarray(fine[0]['rM']), np.asarray(fine[0]['zM'])
        cfg = source['config']
        cv = np.where((z[:-1]+z[1:])/2 < cfg['filmThicknessM'], cfg['filmHeatCapacityJm3K'], cfg['backingHeatCapacityJm3K'])
        alpha = float(np.max(field/(np.pi*np.diff(r*r)[:, None]*np.diff(z)[None, :]*cv)))
        times = np.asarray([r['timeS'] for r in source['history']])
        scales = [r['neutronRateS']/snapshot['result']['neutronRateS'] if r['beamOn'] else 0. for r in source['history']]
        rise = np.r_[0, np.cumsum(np.diff(times)*scales[:-1])*alpha]
        np.testing.assert_allclose(entry['maximumHeatingKS'], alpha, rtol=1e-12, atol=0)
        np.testing.assert_allclose(entry['boundK'], rise, rtol=1e-12, atol=1e-12)
        if entry['timesS'] != times.tolist() or entry['maximumIncrementBoundK'] != max(entry['boundK']):
            raise ValueError('Stale prompt-bound history.')
        rows = [r for r in record['cases'] if r['backing'] == backing]
        for row in rows:
            if row['levels'][-1]['timesS'] != times.tolist():
                raise ValueError('The strict and prompt histories differ.')
        summary['backings'].append(dict(backing=backing,
            primaryPeakRangeK=[min(max(r['levels'][-1]['peakK']) for r in rows), max(max(r['levels'][-1]['peakK']) for r in rows)],
            maximumDifferenceK=max(r['finalDifferenceK'] for r in rows), promptIncrementBoundK=float(max(rise)),
            numericallyExpandedPromptRangeK=[min(max(r['levels'][-1]['peakK'])-r['finalDifferenceK'] for r in rows),
                max(float(np.max(np.asarray(r['levels'][-1]['peakK'])+rise))+r['finalDifferenceK'] for r in rows)]))
    ranges = {r['backing']: r['numericallyExpandedPromptRangeK'] for r in summary['backings']}
    summary['conditionalBackingRangesSeparate'] = ranges['copper'][1] < ranges['stainless316'][0]
    summary['promptBoundSHA256'] = sha(bound_path)
    return summary


if __name__ == '__main__':
    import sys
    folder = Path(sys.argv[1]).resolve()
    print(json.dumps(compare_prompt(folder, sys.argv[2]) if len(sys.argv) == 3 else audit(folder), indent=2))

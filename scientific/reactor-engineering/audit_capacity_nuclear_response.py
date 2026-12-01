"""Recompute the prompt-response gates from retained histories."""
import json
from pathlib import Path
import sys
import numpy as np
from capacity_nuclear_response import ROOT, PARENT
from combined_delivered import sha


def audit(folder):
    folder = Path(folder).resolve()
    result = json.loads((folder/'campaign.json').read_text())
    expected = {(b, c) for b in ('copper', 'stainless316') for c in (50000., 100000.)}
    if len(result['cases']) != 4 or {(r['backing'], r['filmCapacityJm3K']) for r in result['cases']} != expected:
        raise ValueError('Missing or duplicate physical case.')
    if result['qualified'] is not False or result['appIntegrationAllowed'] is not False:
        raise ValueError('Numerical checks cannot establish physical admission.')
    for name, digest in result['sha256'].items():
        if sha(name) != digest:
            raise ValueError('A retained source changed.')
    old = json.loads((PARENT/'film-capacity-v2/campaign.json').read_text())
    new = json.loads((PARENT/'film-capacity-extension/campaign.json').read_text())
    rows = []
    artifacts = [Path(__file__), folder/'campaign.json']
    for case in result['cases']:
        b, cv = case['backing'], case['filmCapacityJm3K']
        a = next(r for r in old['cases'] if (r['backing'], r['filmCapacityJm3K']) == (b, cv))
        z = next(r for r in new['cases'] if (r['backing'], r['filmCapacityJm3K']) == (b, cv))
        if len(case['levels']) != 2 or not np.isfinite(case['sourceDrift']) or case['sourceDrift'] > 1e-6:
            raise ValueError('Invalid source or level count.')
        for level, primary in zip(case['levels'], (a['levels'][-1], z['fine'])):
            settings = ('radialCells', 'coolantCells', 'maxStepS')
            if any(level[k] != primary[k] for k in settings) or level['timesS'] != primary['timesS']:
                raise ValueError('Stale thermal operator or source times.')
            rise = np.asarray(level['riseK'])
            if rise.shape != np.asarray(primary['peakK']).shape or not np.isfinite(rise).all() or min(rise) < -1e-10:
                raise ValueError('Invalid increment history.')
            energy = level['addedEnergyJ']
            checks = [energy, level['addedPowerW'], level['residualJ'], level['integralDifferenceJ']]
            if not np.isfinite(checks).all() or min(checks) < 0:
                raise ValueError('Invalid energy record.')
            if max(checks[2:]) > 1e-8*max(1, energy):
                raise ValueError('Failed energy gate.')
            bracket = [max(primary['peakK']), float(np.max(np.asarray(primary['peakK'])+rise))]
            if bracket != level['combinedPeakBracketK']:
                raise ValueError('Incorrect combined bracket.')
            path = folder/f"{b}-{int(cv)}-{level['radialCells']}.json"
            if json.loads(path.read_text()) != level:
                raise ValueError('Retained level differs from summary.')
            artifacts.append(path)
        difference = float(np.max(np.abs(np.subtract(case['levels'][0]['riseK'], case['levels'][1]['riseK']))))
        passed = difference < .005
        if difference != case['differenceK'] or passed != case['numericalPassed']:
            raise ValueError('Incorrect refinement verdict.')
        rows.append(dict(backing=b, filmCapacityJm3K=cv, differenceK=difference, passed=passed,
            maximumIncrementK=max(case['levels'][-1]['riseK']), combinedPeakBracketK=case['levels'][-1]['combinedPeakBracketK']))
    status = 'NUMERICAL_PASS' if all(r['passed'] for r in rows) else 'NUMERICAL_LIMIT'
    if result['status'] != status:
        raise ValueError('Incorrect campaign status.')
    return dict(status=status, qualified=False, appIntegrationAllowed=False, cases=rows,
        sha256={str(p): sha(p) for p in artifacts})


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    record = audit(folder)
    with (folder/'audit.json').open('x') as stream:
        json.dump(record, stream, indent=2); stream.write('\n')
    print(json.dumps(record['cases'], indent=2))

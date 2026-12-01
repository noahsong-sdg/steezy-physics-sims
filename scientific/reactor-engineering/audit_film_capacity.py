"""Recompute capacity-study comparisons from the retained level histories."""
import json
from pathlib import Path
import sys
import numpy as np
from joint_operating import ROOT, sha
from film_capacity_study import verdict


def check_level(row):
    times, peaks = np.asarray(row['timesS']), np.asarray(row['peakK'])
    if times.shape != peaks.shape or len(times) < 2 or times[0] != 0 or np.any(np.diff(times) <= 0):
        raise ValueError('Invalid retained history times.')
    if not np.isfinite(times).all() or not np.isfinite(peaks).all() or np.any(peaks <= 0):
        raise ValueError('Nonfinite or nonphysical history.')
    residual, energy = row['maximumResidualJ'], row['depositedJ']
    if not np.isfinite([residual, energy]).all() or min(residual, energy) < 0:
        raise ValueError('Invalid energy account.')
    if row['energyPassed'] != (residual < 1e-5*max(1, energy)):
        raise ValueError('Incorrect energy verdict.')


def audit(parent, extension):
    parent, extension = Path(parent).resolve(), Path(extension).resolve()
    old, new = [json.loads((p/'campaign.json').read_text()) for p in (parent, extension)]
    expected = {(b, c) for b in ('copper', 'stainless316') for c in (50000., 100000.)}
    prompt = json.loads((ROOT/'output/graduate-strict-joint-continuation-20261130/prompt-bound.json').read_text())
    for name, digest in prompt['sha256'].items():
        if sha(name) != digest:
            raise ValueError('The original prompt-bound source changed.')
    for record in (old, new):
        if len(record['cases']) != 4 or {(r['backing'], r['filmCapacityJm3K']) for r in record['cases']} != expected:
            raise ValueError('Missing or duplicate backing/capacity case.')
        if record['qualified'] is not False or record['appIntegrationAllowed'] is not False:
            raise ValueError('Numerical convergence cannot establish physical admission.')
        for name, digest in record['sha256'].items():
            if sha(ROOT/name) != digest:
                raise ValueError('A retained input or level changed.')
    rows = []
    for current in new['cases']:
        b, cv = current['backing'], current['filmCapacityJm3K']
        previous = next(r for r in old['cases'] if (r['backing'], r['filmCapacityJm3K']) == (b, cv))
        if verdict(previous['levels']) != {k: previous[k] for k in ('differencesK', 'numericalPassed')}:
            raise ValueError('Original failed comparison changed.')
        levels = previous['levels']+[current['fine']]
        settings = [(r['radialCells'], r['coolantCells'], r['maxStepS']) for r in levels]
        if settings != [(32,16,.003125),(64,32,.0015625),(128,64,.00078125),(256,128,.000390625)]:
            raise ValueError('Missing or stale declared resolution settings.')
        for level in levels:
            check_level(level)
            file = (extension if level['radialCells'] == 256 else parent)/f"{b}-{int(cv)}-{level['radialCells']}.json"
            if json.loads(file.read_text()) != level:
                raise ValueError('The retained level differs from the summary.')
        a, z = levels[-2:]
        if a['timesS'] != z['timesS']:
            raise ValueError('Comparison times differ.')
        difference = float(np.max(np.abs(np.subtract(a['peakK'], z['peakK']))))
        passed = difference < .05 and difference < previous['differencesK'][-1] and z['energyPassed']
        if current['differenceK'] != difference or current['numericalPassed'] != passed:
            raise ValueError('Incorrect extension verdict.')
        original = next(r for r in prompt['backings'] if r['backing'] == b)
        source = json.loads((ROOT/f'output/graduate-target-joint-20261129/{b}-joint-2/input.json').read_text())
        increment = original['maximumIncrementBoundK']*max(1., source['config']['filmHeatCapacityJm3K']/cv)
        if current['conservativePromptIncrementK'] != increment or current['combinedPromptUpperK'] != increment+max(z['peakK']):
            raise ValueError('Incorrect changed-capacity prompt envelope.')
        rows.append(dict(backing=b, filmCapacityJm3K=cv, differenceK=difference, passed=bool(passed), primaryPeakK=max(z['peakK'])))
    status = 'NUMERICAL_PASS' if all(r['passed'] for r in rows) else 'NUMERICAL_LIMIT'
    if new['status'] != status:
        raise ValueError('Incomplete or incorrect campaign status.')
    return dict(status=status, cases=rows, qualified=False, appIntegrationAllowed=False,
        sha256={str(p.relative_to(ROOT)): sha(p) for p in (Path(__file__), parent/'campaign.json', extension/'campaign.json')})


if __name__ == '__main__':
    result = audit(*sys.argv[1:])
    output = Path(sys.argv[2])/'audit.json'
    with output.open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(result['status'])

"""Fixed-source capacity sensitivity; this does not select a physical LiT law."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import time
import numpy as np
from thermal import solve
from joint_operating import ROOT, sha

LEVELS = [(32, 16, .003125), (64, 32, .0015625), (128, 64, .00078125)]


def changed(source, capacity):
    if not np.isfinite(capacity) or capacity <= 0:
        raise ValueError('Supply positive finite film heat capacity.')
    result = deepcopy(source)
    result['config']['filmHeatCapacityJm3K'] = capacity
    return result


def verdict(rows):
    if len(rows) != 3 or any(r['timesS'] != rows[0]['timesS'] for r in rows):
        raise ValueError('Retain three levels at identical source times.')
    differences = [float(np.max(np.abs(np.subtract(a['peakK'], b['peakK']))))
                   for a, b in zip(rows, rows[1:])]
    if not np.isfinite(differences).all():
        raise ValueError('Nonfinite thermal differences.')
    passed = differences[-1] < .05 and (differences[-1] < differences[0] or max(differences) < 1e-7)
    return dict(differencesK=differences, numericalPassed=bool(passed and all(r['energyPassed'] for r in rows)))


def run(folder):
    folder = Path(folder).resolve()
    folder.mkdir(exist_ok=False)
    parent = ROOT/'output/graduate-strict-joint-continuation-20261130/prompt-bound.json'
    prompt = json.loads(parent.read_text())
    for name, digest in prompt['sha256'].items():
        if sha(name) != digest:
            raise ValueError('The retained prompt source changed.')
    result = dict(qualified=False, appIntegrationAllowed=False, status='RUNNING', cases=[], sha256={})
    paths = [Path(__file__), Path(__file__).with_name('thermal.py'), Path(__file__).with_name('rust_thermal.py'), parent,
             ROOT/'docs/requirements/studies/S-01-COMPLETION-ACCOUNTS.md']
    result['sha256'] = {str(p.relative_to(ROOT)): sha(p) for p in paths}
    (folder/'campaign.json').write_text(json.dumps(result, indent=2)+'\n')
    started = time.monotonic()
    for backing in ('copper', 'stainless316'):
        base = ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2'
        paths += [base/'input.json', base/'case.json']
        source = json.loads((base/'input.json').read_text())
        settings = json.loads((base/'case.json').read_text())
        bound = next(r for r in prompt['backings'] if r['backing'] == backing)
        for capacity in (50000., 100000.):
            altered = changed(source, capacity)
            rows = []
            for nr, nc, dt in LEVELS:
                c = dict(settings, radialCells=nr, coolantCells=nc, maxStepS=dt)
                response = solve(altered, c, retain_fields=False)
                history = response['history']
                row = dict(radialCells=nr, coolantCells=nc, maxStepS=dt,
                    timesS=[r['timeS'] for r in history], peakK=[r['maximumK'] for r in history],
                    maximumResidualJ=max(abs(r['energyResidualJ']) for r in history),
                    depositedJ=history[-1]['depositedJ'], numericalBackend=response['numericalBackend'],
                    singlePhaseLimitExceeded=response['singlePhaseLimitExceeded'])
                row['energyPassed'] = row['maximumResidualJ'] < 1e-5*max(1, row['depositedJ'])
                path = folder/f'{backing}-{int(capacity)}-{nr}.json'
                path.write_text(json.dumps(row, indent=2)+'\n')
                paths.append(path); rows.append(row)
                print(backing, capacity, nr, max(row['peakK']), flush=True)
            # Increasing 1/C in film by this ratio bounds every original source bin.
            factor = max(1., source['config']['filmHeatCapacityJm3K']/capacity)
            rise = np.asarray(bound['boundK'])*factor
            result['cases'].append(dict(backing=backing, filmCapacityJm3K=capacity, levels=rows,
                **verdict(rows), conservativePromptIncrementK=float(max(rise)),
                primaryPeakK=max(rows[-1]['peakK']),
                combinedPromptUpperK=float(max(np.asarray(rows[-1]['peakK'])+rise))))
            result['sha256'] = {str(p.relative_to(ROOT)): sha(p) for p in paths}
            (folder/'campaign.json').write_text(json.dumps(result, indent=2)+'\n')
    result.update(status='NUMERICAL_PASS' if all(r['numericalPassed'] for r in result['cases']) else 'NUMERICAL_LIMIT',
                  elapsedS=time.monotonic()-started)
    (folder/'campaign.json').write_text(json.dumps(result, indent=2)+'\n')


if __name__ == '__main__':
    run(sys.argv[1])

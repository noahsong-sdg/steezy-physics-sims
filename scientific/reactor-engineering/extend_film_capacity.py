"""Retain the failed capacity campaign and add one declared joint level."""
from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path
import sys
import numpy as np
from film_capacity_study import changed, ROOT, sha
from thermal import solve


def worker(task):
    backing, capacity, folder = task
    base = ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2'
    source = changed(json.loads((base/'input.json').read_text()), capacity)
    settings = json.loads((base/'case.json').read_text())
    settings.update(radialCells=256, coolantCells=128, maxStepS=.000390625)
    response = solve(source, settings, retain_fields=False)
    h = response['history']
    row = dict(radialCells=256, coolantCells=128, maxStepS=.000390625,
        timesS=[r['timeS'] for r in h], peakK=[r['maximumK'] for r in h],
        maximumResidualJ=max(abs(r['energyResidualJ']) for r in h), depositedJ=h[-1]['depositedJ'],
        numericalBackend=response['numericalBackend'], singlePhaseLimitExceeded=response['singlePhaseLimitExceeded'])
    row['energyPassed'] = row['maximumResidualJ'] < 1e-5*max(1, row['depositedJ'])
    path = Path(folder)/f'{backing}-{int(capacity)}-256.json'
    with path.open('x') as stream:
        json.dump(row, stream, indent=2); stream.write('\n')
    return backing, capacity, path, row


def run(parent, folder):
    parent, folder = Path(parent).resolve(), Path(folder).resolve()
    source = json.loads((parent/'campaign.json').read_text())
    if source['status'] != 'NUMERICAL_LIMIT' or len(source['cases']) != 4:
        raise ValueError('Retain the complete original failed campaign.')
    for name, digest in source['sha256'].items():
        if sha(ROOT/name) != digest:
            raise ValueError('Parent input or result changed.')
    folder.mkdir(exist_ok=False)
    result = dict(status='RUNNING', qualified=False, appIntegrationAllowed=False, cases=[],
        sha256={str(p.relative_to(ROOT)): sha(p) for p in (Path(__file__), parent/'campaign.json',
            ROOT/'docs/requirements/studies/S-02-CAPACITY-EXTENSION.md')})
    def save():
        (folder/'campaign.json').write_text(json.dumps(result, indent=2)+'\n')
    save()
    tasks = [(r['backing'], r['filmCapacityJm3K'], str(folder)) for r in source['cases']]
    with ProcessPoolExecutor(max_workers=4) as pool:
        for backing, capacity, path, row in pool.map(worker, tasks):
            old = next(r for r in source['cases'] if r['backing'] == backing and r['filmCapacityJm3K'] == capacity)
            previous = old['levels'][-1]
            if row['timesS'] != previous['timesS']:
                raise ValueError('Thermal comparison times differ.')
            difference = float(np.max(np.abs(np.subtract(row['peakK'], previous['peakK']))))
            result['cases'].append(dict(backing=backing, filmCapacityJm3K=capacity, fine=row,
                differenceK=difference, numericalPassed=difference < .05 and difference < old['differencesK'][-1] and row['energyPassed'],
                primaryPeakK=max(row['peakK']), conservativePromptIncrementK=old['conservativePromptIncrementK'],
                combinedPromptUpperK=old['conservativePromptIncrementK']+max(row['peakK'])))
            result['sha256'][str(path.relative_to(ROOT))] = sha(path)
            save(); print(backing, capacity, difference, flush=True)
    result['status'] = 'NUMERICAL_PASS' if all(r['numericalPassed'] for r in result['cases']) else 'NUMERICAL_LIMIT'
    save()


if __name__ == '__main__':
    run(*sys.argv[1:])

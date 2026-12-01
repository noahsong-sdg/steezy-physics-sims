"""Continue the unchanged strict solves with four independent case workers."""
from concurrent.futures import ProcessPoolExecutor, as_completed
from copy import deepcopy
import json
from pathlib import Path
import shutil
import sys
import time
from strict_joint import ROOT, PARENT, LEVELS, change_interface, compare, solve, tube_flow, sha
from joint_nuclear import validate_identities


def solve_case(task):
    row, folder, previous = task
    backing, name = row['backing'], row['name']
    old = ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2'
    original = json.loads((old/'input.json').read_text())
    settings = json.loads((old/'case.json').read_text())
    source = change_interface(original, row['contactM2KPerW'], row['conductivityFactor'])
    settings['coolant']['massFlowKgS'] = row['massFlowKgS']
    tube_flow(settings['coolant'], row['massFlowKgS'])
    item = {key: row[key] for key in ('backing', 'name', 'contactM2KPerW', 'massFlowKgS', 'conductivityFactor')}
    item['levels'] = []
    for nr, nc, dt in LEVELS:
        path = folder/f'{backing}-{name}-{nr}.json'
        retained = previous/f'{backing}-{name}-{nr}.json'
        if retained.exists():
            shutil.copyfile(retained, path)
            result = json.loads(path.read_text())
        else:
            case = deepcopy(settings)
            case.update(radialCells=nr, coolantCells=nc, maxStepS=dt)
            start = time.monotonic()
            response = solve(source, case, retain_fields=False)
            history = response['history']
            energy = max(r['depositedJ'] for r in history)
            residual = max(abs(r['energyResidualJ']) for r in history)
            result = dict(radialCells=nr, coolantCells=nc, maxStepS=dt, elapsedS=time.monotonic()-start,
                timesS=[r['timeS'] for r in history], peakK=[r['maximumK'] for r in history],
                maximumResidualJ=residual, depositedJ=energy, energyPassed=residual < 1e-5*max(1, energy),
                singlePhaseLimitExceeded=response['singlePhaseLimitExceeded'], numericalBackend=response['numericalBackend'])
            with path.open('x') as stream:
                json.dump(result, stream, indent=2)
                stream.write('\n')
        item['levels'].append(result)
    item['finalDifferenceK'] = compare(*item['levels'])
    item['numericalPassed'] = item['finalDifferenceK'] < .05 and all(r['energyPassed'] for r in item['levels'])
    return item


def run(previous, folder):
    previous, folder = Path(previous).resolve(), Path(folder).resolve()
    checkpoint = json.loads((previous/'checkpoint.json').read_text())
    if checkpoint['status'] != 'STOPPED_AT_LEVEL_CHECKPOINT' or sha(previous/'campaign.json') != checkpoint['campaignSHA256']:
        raise ValueError('Require a stopped, unchanged level checkpoint.')
    record = json.loads((previous/'campaign.json').read_text())
    validate_identities({str(ROOT/p): h for p, h in record['sha256'].items()})
    for item in record['cases']:
        for level in item['levels']:
            path = previous/f"{item['backing']}-{item['name']}-{level['radialCells']}.json"
            if json.loads(path.read_text()) != level or str(path.relative_to(ROOT)) not in record['sha256']:
                raise ValueError('The retained level is not covered by the checkpoint.')
    parent = json.loads((PARENT/'joint-target.json').read_text())
    validate_identities(parent['SHA256'])
    rows = [r for r in parent['cases'] if not r.get('excluded')]
    folder.mkdir(parents=True, exist_ok=False)
    record.update(status='RUNNING', cases=[], scheduling='four case workers; one BLAS/OpenMP thread each')
    record['continuedFrom'] = str(previous.relative_to(ROOT))
    for path in [previous/'campaign.json', previous/'checkpoint.json', Path(__file__),
                 ROOT/'docs/requirements/studies/S-02-STRICT-JOINT-CONTINUATION.md']:
        record['sha256'][str(path.relative_to(ROOT))] = sha(path)
    for row in rows:
        old = ROOT/f"output/graduate-target-joint-20261129/{row['backing']}-joint-2"
        for name in ('input.json', 'case.json'):
            record['sha256'][str((old/name).relative_to(ROOT))] = sha(old/name)
    receipt = folder/'campaign.json'
    def save():
        receipt.write_text(json.dumps(record, indent=2)+'\n')
    save()
    with ProcessPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(solve_case, (row, folder, previous)) for row in rows]
        for future in as_completed(futures):
            item = future.result()
            record['cases'].append(item)
            for level in item['levels']:
                path = folder/f"{item['backing']}-{item['name']}-{level['radialCells']}.json"
                record['sha256'][str(path.relative_to(ROOT))] = sha(path)
            save()
            print(item['backing'], item['name'], 'difference K', item['finalDifferenceK'], flush=True)
    validate_identities({str(ROOT/p): h for p, h in record['sha256'].items()})
    record['status'] = 'NUMERICAL_PASS' if all(r['numericalPassed'] for r in record['cases']) else 'NUMERICAL_LIMIT'
    save()


if __name__ == '__main__':
    run(*sys.argv[1:])

"""Calculate prompt response for each retained film-capacity operator."""
from concurrent.futures import ProcessPoolExecutor
from copy import deepcopy
import json
from pathlib import Path
import sys
import numpy as np
from film_capacity_study import changed, ROOT
from joint_nuclear import envelope, validate_identities
from combined_delivered import sha, remap
from thermal import solve, grids

PARENT = ROOT/'output/graduate-study-completion-20261130'
TRANSPORT = ROOT/'output/graduate-study-losses-20261130/transport-v2'


def compare(primary, response, inlet, scales, power):
    history = response['history']
    times = [h['timeS'] for h in history]
    if times != primary['timesS']:
        raise ValueError('Primary and response times differ.')
    rise = np.asarray([h['maximumK']-inlet for h in history])
    expected = float(np.dot(np.diff(times), scales[:-1])*power.sum())
    residual = max(abs(h['energyResidualJ']) for h in history)
    difference = abs(history[-1]['depositedJ']-expected)
    if not np.isfinite(rise).all() or min(rise) < -1e-10:
        raise ValueError('Invalid passive response.')
    if not np.isfinite([expected, residual, difference]).all() or max(residual, difference) > 1e-8*max(1, expected):
        raise ValueError('Nuclear energy audit failed.')
    return dict(timesS=times, riseK=rise.tolist(), addedPowerW=float(power.sum()),
        addedEnergyJ=expected, residualJ=residual, integralDifferenceJ=difference,
        combinedPeakBracketK=[max(primary['peakK']), float(np.max(np.asarray(primary['peakK'])+rise))])


def worker(task):
    case, previous, transport, folder = task
    backing, capacity = case['backing'], case['filmCapacityJm3K']
    base = ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2'
    source = json.loads((base/'input.json').read_text())
    settings = json.loads((base/'case.json').read_text())
    snapshot = json.loads((TRANSPORT/f'{backing}-source.json').read_text())
    if source['source'] != snapshot['beam']:
        raise ValueError('Charged and nuclear source identities differ.')
    rates = np.array([r['neutronRateS'] for r in source['history']])
    active = np.array([bool(r['beamOn']) for r in source['history']])
    reference = snapshot['result']['neutronRateS']
    drift = float(np.max(np.abs(rates[active]/reference-1)))
    if drift > 1e-6:
        raise ValueError('Frozen source drift exceeds its allowance.')
    scales = np.where(active, rates/reference, 0.)
    fine = [r for r in transport['runs'] if r['backing'] == backing and r['rings'] == 4]
    field = envelope(fine)
    run = changed(source, capacity)
    run['config']['initialK'] = settings['coolant']['inletK']
    for row in run['history']:
        row['cellDepositedPowerW'] = [0.]*len(row['cellDepositedPowerW'])
        row['assemblyHeatW'] = 0.
    levels = []
    for primary in (previous['levels'][-1], case['fine']):
        c = deepcopy(settings)
        c.update({k: primary[k] for k in ('radialCells', 'coolantCells', 'maxStepS')})
        r, z, *_ = grids(run, c)
        power = remap(fine[0], field, r, z)
        response = solve(run, c, additional_power=scales[:, None, None]*power, retain_fields=False)
        row = compare(primary, response, c['coolant']['inletK'], scales, power)
        row.update({k: c[k] for k in ('radialCells', 'coolantCells', 'maxStepS')})
        row['numericalBackend'] = response['numericalBackend']
        levels.append(row)
        path = Path(folder)/f'{backing}-{int(capacity)}-{c["radialCells"]}.json'
        with path.open('x') as stream:
            json.dump(row, stream, indent=2); stream.write('\n')
        print(backing, capacity, c['radialCells'], max(row['riseK']), flush=True)
    difference = float(np.max(np.abs(np.subtract(levels[0]['riseK'], levels[1]['riseK']))))
    return dict(backing=backing, filmCapacityJm3K=capacity, sourceDrift=drift, levels=levels,
        differenceK=difference, numericalPassed=difference < .005)


def main(folder):
    folder = Path(folder).resolve()
    parent = json.loads((PARENT/'film-capacity-extension/campaign.json').read_text())
    previous = json.loads((PARENT/'film-capacity-v2/campaign.json').read_text())
    transport = json.loads((TRANSPORT/'transport.json').read_text())
    if parent['status'] != 'NUMERICAL_PASS' or len(parent['cases']) != 4 or not transport['complete']:
        raise ValueError('Require complete parent studies.')
    for record in (parent, previous):
        validate_identities({str(ROOT/p): h for p, h in record['sha256'].items()})
    validate_identities(transport['dependencies'])
    for row in transport['runs']:
        base = TRANSPORT/f"{row['backing']}-r{row['rings']}-z{row['depth']}-s{row['seed']}"
        validate_identities({str(base/p): h for p, h in row['artifactSHA256'].items()})
    paths = [Path(__file__), ROOT/'docs/requirements/studies/S-02-CAPACITY-NUCLEAR-RESPONSE.md',
        PARENT/'film-capacity-extension/campaign.json', PARENT/'film-capacity-v2/campaign.json', TRANSPORT/'transport.json']
    paths += [Path(__file__).with_name(n) for n in ('thermal.py', 'rust_thermal.py', 'film_capacity_study.py', 'joint_nuclear.py', 'combined_delivered.py')]
    for backing in ('copper', 'stainless316'):
        paths += [ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2/{n}' for n in ('input.json', 'case.json')]
        paths.append(TRANSPORT/f'{backing}-source.json')
    identities = {str(p): sha(p) for p in paths}
    folder.mkdir(exist_ok=False)
    result = dict(status='RUNNING', qualified=False, appIntegrationAllowed=False, cases=[], sha256=identities)
    path = folder/'campaign.json'
    path.write_text(json.dumps(result, indent=2)+'\n')
    tasks = [(c, next(p for p in previous['cases'] if (p['backing'], p['filmCapacityJm3K']) ==
        (c['backing'], c['filmCapacityJm3K'])), transport, str(folder)) for c in parent['cases']]
    with ProcessPoolExecutor(max_workers=4) as pool:
        for case in pool.map(worker, tasks):
            result['cases'].append(case)
            path.write_text(json.dumps(result, indent=2)+'\n')
    validate_identities(identities)
    result['status'] = 'NUMERICAL_PASS' if all(c['numericalPassed'] for c in result['cases']) else 'NUMERICAL_LIMIT'
    path.write_text(json.dumps(result, indent=2)+'\n')


if __name__ == '__main__':
    main(sys.argv[1])

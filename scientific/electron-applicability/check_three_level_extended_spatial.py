"""Declared five-case 1024/2048-cell study after full replay qualification."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from check_three_level_native import native
from check_three_level_spatial import fractions, split_initial, spatial_difference
from verify_three_level_paired import verify as verify_paired


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def prerequisites(executable, archive, base, private):
    replay_path = base/'extended-replay-summary.json'
    replay = json.loads(replay_path.read_text())
    if replay['callCount'] != 244 or replay['passingCalls'] != 244:
        raise ValueError('Require all 244 replay comparisons')
    subprocess.run([sys.executable, str(Path(__file__).with_name('verify_three_level_gmres.py')),
        str(replay_path), str(private/'three-level-extended-replay-20261130'),
        str(archive), str(executable)], check=True)
    if replay['physicalValidation'] or replay['appIntegrationAllowed']:
        raise ValueError('Invalid replay admission claim')
    for name, expected in replay['sourceSHA256'].items():
        if digest(Path(__file__).with_name(name)) != expected:
            raise ValueError(f'Current source differs from qualified source: {name}')
    verify_paired(base/'preconditioned-paired-summary.json',
        private/'three-level-preconditioned-paired-20261130',
        Path('/tmp/three-level-larger'), Path('/tmp/three-level-preconditioned'))
    baseline_path = base/'finer-spatial-summary.json'
    baseline = json.loads(baseline_path.read_text())
    raw = private/'three-level-finer-spatial-20261130'
    if digest(raw/'manifest.json') != baseline['rawManifestSHA256']:
        raise ValueError('Changed finer manifest')
    for name, expected in json.loads((raw/'manifest.json').read_text()).items():
        if digest(raw/name) != expected:
            raise ValueError(f'Changed finer artifact: {name}')
    cases = [case for case in baseline['cases'] if not case['passed']]
    identities = {(c['tau'], c['theta'], c['q']) for c in cases}
    expected = {(1000.,1.,.001),(100000.,1.,.001),(1000.,1.,.1),
                (1000.,5.,.001),(100000.,5.,.001)}
    if baseline['caseCount'] != 9 or baseline['passingCases'] != 4 or len(cases) != 5 or identities != expected:
        raise ValueError('Require all five retained spatial failures')
    return baseline, cases, raw


if __name__ == '__main__':
    executable, archive, output, raw = map(Path, sys.argv[1:])
    executable = executable.resolve()
    base = output.parent
    private = Path('/Users/noahs/Developer/plasma-private-data')
    baseline, cases, previous_raw = prerequisites(executable, archive, base, private)
    helpers = ['check_three_level_extended_spatial.py','check_three_level_spatial.py',
               'check_three_level_native.py','verify_three_level_gmres.py','verify_three_level_paired.py']
    identities = {name:digest(Path(__file__).with_name(name)) for name in helpers}
    sources = {p.name:digest(p) for p in archive.glob('*.rs')}
    binary = digest(executable)
    raw.mkdir(exist_ok=False)
    rows = []; calls = []
    def run(tau, theta, q, cells, initial, angles=64, frequencies=128):
        payload, result, row, state = native(executable, tau, theta, q, initial,
            cells=cells, angles=angles, frequencies=frequencies)
        row.update(cells=cells, angles=angles, frequencies=frequencies)
        name = f'{tau}-{theta}-{q}-{cells}-{angles}-{frequencies}'
        for suffix, text in [('in',payload),('csv',result.stdout),('time.txt',result.stderr)]:
            (raw/f'{name}.{suffix}').write_text(text)
        calls.append(row)
        with (raw/'calls.jsonl').open('a') as stream:
            stream.write(json.dumps(row)+'\n')
        print(json.dumps(row), flush=True)
        return row, state
    for case in cases:
        tau, theta, q = (case[k] for k in ('tau','theta','q'))
        old = next(c for c in baseline['calls'] if
            tuple(c[k] for k in ('tau','theta','q','cells','angles','frequencies')) ==
            (tau,theta,q,512,64,128))
        if not old['passed']:
            raise ValueError('Unbalanced initial state')
        state = np.loadtxt(previous_raw/f'{tau}-{theta}-{q}-512-64-128.csv', delimiter=',', skiprows=3)
        solutions = {512:(old,state)}; previous = solutions[512]
        row = dict(tau=tau,theta=theta,q=q,passed=False,initialInventoryErrors=[])
        for cells in (1024,2048):
            initial, error = split_initial(tau, previous[1])
            row['initialInventoryErrors'].append(error)
            diagnostic, state = run(tau,theta,q,cells,initial)
            if not diagnostic['passed']:
                break
            if not np.allclose(state[:,1], fractions(tau,cells),rtol=0,atol=1e-12):
                raise ValueError('Changed physical mesh')
            previous = diagnostic,state; solutions[cells] = previous
        if 2048 in solutions:
            row['coarseSpatial'] = spatial_difference(solutions[512],solutions[1024])
            row['spatial'] = spatial_difference(solutions[1024],solutions[2048])
            checks = []
            for angles, frequencies in ((128,128),(64,256)):
                diagnostic,state = run(tau,theta,q,2048,solutions[2048][1][:,5:7].ravel(),angles,frequencies)
                check = dict(angles=angles,frequencies=frequencies,passed=False)
                if diagnostic['passed']:
                    population = float(np.max(abs(state[:,2:5]-solutions[2048][1][:,2:5])))
                    power = abs(diagnostic['escaped']/solutions[2048][0]['escaped']-1)
                    check.update(populationChange=population,escapedPowerChange=power,
                        passed=population<=1e-6 and power<=1e-5)
                checks.append(check)
            row.update(quadrature=checks,passed=row['spatial']['passed'] and all(c['passed'] for c in checks))
        rows.append(row)
    for name, expected in identities.items():
        if digest(Path(__file__).with_name(name)) != expected:
            raise ValueError(f'Helper changed: {name}')
    if digest(executable) != binary or any(digest(archive/n)!=h or digest(Path(__file__).with_name(n))!=h for n,h in sources.items()):
        raise ValueError('Candidate changed')
    (raw/'manifest.json').write_text(json.dumps({p.name:digest(p) for p in sorted(raw.iterdir())},indent=2)+'\n')
    summary = dict(caseCount=len(rows),passingCases=sum(r['passed'] for r in rows),cases=rows,calls=calls,
        sourceSHA256=sources,runnerSHA256=identities,executableSHA256=binary,
        baselineSHA256=digest(base/'finer-spatial-summary.json'),qualificationSHA256=digest(base/'extended-replay-summary.json'),
        performanceSHA256=digest(base/'preconditioned-paired-summary.json'),rawManifestSHA256=digest(raw/'manifest.json'),
        physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==5 and all(r['passed'] for r in rows) else 1)

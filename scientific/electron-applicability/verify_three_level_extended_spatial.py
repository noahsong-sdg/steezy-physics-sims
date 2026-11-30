"""Independently recompute extended mesh initialization and acceptance decisions."""
import json
from pathlib import Path
import re
import sys
import numpy as np
from check_three_level_extended_spatial import digest, prerequisites
from check_three_level_spatial import fractions, split_initial, spatial_difference


def verify(summary_path, raw, archive, executable):
    summary = json.loads(summary_path.read_text())
    assert not summary['physicalValidation'] and not summary['appIntegrationAllowed']
    baseline, cases, previous_raw = prerequisites(executable,archive,summary_path.parent,
        Path('/Users/noahs/Developer/plasma-private-data'))
    for key, name in [('baselineSHA256','finer-spatial-summary.json'),
                      ('qualificationSHA256','extended-replay-summary.json'),
                      ('performanceSHA256','preconditioned-paired-summary.json')]:
        assert summary[key] == digest(summary_path.parent/name)
    assert summary['executableSHA256'] == digest(executable)
    for identities, directory in [('sourceSHA256',archive),('runnerSHA256',Path(__file__).parent)]:
        for name, expected in summary[identities].items():
            assert digest(directory/name) == expected
    assert digest(raw/'manifest.json') == summary['rawManifestSHA256']
    manifest = json.loads((raw/'manifest.json').read_text())
    for name, expected in manifest.items():
        assert digest(raw/name) == expected
    calls = [json.loads(line) for line in (raw/'calls.jsonl').read_text().splitlines()]
    assert calls == summary['calls']
    required = {'calls.jsonl'}; cursor = 0; decisions = []
    def read(tau,theta,q,cells,initial,angles=64,frequencies=128):
        nonlocal cursor
        row = calls[cursor]; cursor += 1
        assert tuple(row[k] for k in ('tau','theta','q','cells','angles','frequencies')) == (tau,theta,q,cells,angles,frequencies)
        name = f'{tau}-{theta}-{q}-{cells}-{angles}-{frequencies}'
        required.update(f'{name}.{suffix}' for suffix in ('in','csv','time.txt'))
        payload = f'{tau} {theta} {q} {angles} {frequencies} {cells}\n'+' '.join(f'{v:.17g}' for v in initial)+'\n'
        assert (raw/f'{name}.in').read_text() == payload
        timing = (raw/f'{name}.time.txt').read_text()
        peak = re.search(r'(\d+)\s+maximum resident set size',timing)
        assert row['peakRSSBytes'] == (int(peak[1]) if peak else None)
        assert np.isfinite(row['elapsedSeconds']) and row['elapsedSeconds'] > 0
        if row['returnCode'] != 0:
            assert row['passed'] is False
            return row,None
        lines = (raw/f'{name}.csv').read_text().splitlines()
        diagnostic = dict(zip(lines[0].split(','),map(float,lines[1].split(','))))
        assert np.isfinite(list(diagnostic.values())).all()
        for key,value in diagnostic.items():
            assert row[key] == value
        passed = bool(peak and diagnostic['residual']<=1e-10 and diagnostic['normalization']<=1e-12
            and diagnostic['bound_distance']>1e-4 and diagnostic['collision_error']<=1e-7 and diagnostic['radiation_error']<=1e-7)
        assert row['passed'] == passed
        state = np.loadtxt(raw/f'{name}.csv',delimiter=',',skiprows=3)
        assert state.shape == (cells,7) and np.isfinite(state).all()
        np.testing.assert_allclose(state[:,1],fractions(tau,cells),rtol=0,atol=1e-12)
        return row,state
    for case in cases:
        tau,theta,q = (case[k] for k in ('tau','theta','q'))
        old = next(c for c in baseline['calls'] if tuple(c[k] for k in
            ('tau','theta','q','cells','angles','frequencies'))==(tau,theta,q,512,64,128))
        state = np.loadtxt(previous_raw/f'{tau}-{theta}-{q}-512-64-128.csv',delimiter=',',skiprows=3)
        solutions = {512:(old,state)}; previous = solutions[512]
        decision = dict(tau=tau,theta=theta,q=q,passed=False,initialInventoryErrors=[])
        for cells in (1024,2048):
            initial,error = split_initial(tau,previous[1]); decision['initialInventoryErrors'].append(error)
            result = read(tau,theta,q,cells,initial)
            if not result[0]['passed']:
                break
            previous = result; solutions[cells] = result
        if 2048 in solutions:
            decision['coarseSpatial'] = spatial_difference(solutions[512],solutions[1024])
            decision['spatial'] = spatial_difference(solutions[1024],solutions[2048])
            checks = []
            for angles,frequencies in ((128,128),(64,256)):
                row,state = read(tau,theta,q,2048,solutions[2048][1][:,5:7].ravel(),angles,frequencies)
                check = dict(angles=angles,frequencies=frequencies,passed=False)
                if row['passed']:
                    population = float(np.max(abs(state[:,2:5]-solutions[2048][1][:,2:5])))
                    power = abs(row['escaped']/solutions[2048][0]['escaped']-1)
                    check.update(populationChange=population,escapedPowerChange=power,
                        passed=population<=1e-6 and power<=1e-5)
                checks.append(check)
            decision.update(quadrature=checks,passed=decision['spatial']['passed'] and all(c['passed'] for c in checks))
        decisions.append(decision)
    assert cursor == len(calls) and set(manifest) == required
    assert decisions == summary['cases'] and summary['caseCount'] == len(decisions) == 5
    assert summary['passingCases'] == sum(c['passed'] for c in decisions)
    print(f"Verified {len(calls)} exact calls, inventories, identities, and all five decisions. Passing: {summary['passingCases']}/5.")


if __name__ == '__main__':
    verify(*map(Path,sys.argv[1:]))

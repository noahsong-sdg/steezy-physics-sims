"""Recompute paired benchmark correctness, ordering, identities, and medians."""
import hashlib
import json
from pathlib import Path
import re
import statistics
import sys
import numpy as np
from check_three_level_direct_spatial import compare


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(summary_path, raw, reference, candidate):
    summary = json.loads(summary_path.read_text())
    rows = summary['calls']
    assert summary['callCount'] == len(rows) == 56
    assert summary['passingCalls'] == sum(r['comparisonPassed'] for r in rows)
    assert summary['isolatedMachine'] is False
    assert summary['physicalValidation'] is False and summary['appIntegrationAllowed'] is False
    base = summary_path.parent
    private = Path('/Users/noahs/Developer/plasma-private-data')
    for label, executable in [('compact', reference), ('preconditioned', candidate)]:
        assert digest(executable) == summary['executableSHA256'][label]
    for name, expected in summary['runnerSHA256'].items():
        assert digest(Path(__file__).with_name(name)) == expected
    assert digest(base/'preconditioned-replay-summary.json') == summary['qualificationSHA256']
    assert digest(base/'larger-summary.json') == summary['originalQualificationSHA256']
    qualified = json.loads((base/'preconditioned-replay-summary.json').read_text())
    original = json.loads((base/'larger-summary.json').read_text())
    assert qualified['callCount'] == qualified['passingCalls'] == 244
    assert original['callCount'] == original['passingCalls'] == 208
    assert qualified['executableSHA256'] == summary['executableSHA256']['preconditioned']
    assert original['executableSHA256'] == summary['executableSHA256']['compact']
    assert digest(raw/'manifest.json') == summary['rawManifestSHA256']
    manifest = json.loads((raw/'manifest.json').read_text())
    assert len(manifest) == 169
    for name, expected in manifest.items():
        assert digest(raw/name) == expected, name
    assert rows == [json.loads(line) for line in (raw/'calls.jsonl').read_text().splitlines()]
    baselines = {}
    for cells, stem in [(128, 'fine'), (512, 'finer')]:
        path = base/f'{stem}-spatial-summary.json'
        assert digest(path) == summary['baselineSHA256'][str(cells)]
        old = json.loads(path.read_text())
        directory = private/f'three-level-{stem}-spatial-20261130'
        assert digest(directory/'manifest.json') == old['rawManifestSHA256']
        for name, expected in json.loads((directory/'manifest.json').read_text()).items():
            assert digest(directory/name) == expected
        baselines[cells] = old, directory
    cursor = 0
    required_files = {'calls.jsonl'}
    for case in summary['cases']:
        tau, cells = case['tau'], case['cells']
        old, directory = baselines[cells]
        name = f'{tau}-1.0-0.001-{cells}-64-128'
        baseline = next(r for r in old['calls'] if (r['tau'], r['theta'], r['q'], r['cells'], r['angles'], r['frequencies']) == (tau, 1., .001, cells, 64, 128))
        expected = np.loadtxt(directory/f'{name}.csv', delimiter=',', skiprows=3)
        for sample in range(7):
            for mode in (['compact', 'preconditioned'] if sample % 2 == 0 else ['preconditioned', 'compact']):
                row = rows[cursor]; cursor += 1
                assert (row['tau'], row['theta'], row['q'], row['cells'], row['sample'], row['mode']) == (tau, 1., .001, cells, sample, mode)
                key = f'{name}-{sample}-{mode}'
                required_files.update(f'{key}.{suffix}' for suffix in ['in', 'csv', 'time.txt'])
                assert (raw/f'{key}.in').read_bytes() == (directory/f'{name}.in').read_bytes()
                assert np.isfinite(row['elapsedSeconds']) and row['elapsedSeconds'] > 0
                timing = (raw/f'{key}.time.txt').read_text()
                peak = re.search(r'(\d+)\s+maximum resident set size', timing)
                assert peak and int(peak[1]) == row['peakRSSBytes'] > 0
                assert row['returnCode'] == 0
                lines = (raw/f'{key}.csv').read_text().splitlines()
                diagnostic = dict(zip(lines[0].split(','), map(float, lines[1].split(','))))
                assert np.isfinite(list(diagnostic.values())).all()
                for field, value in diagnostic.items(): assert row[field] == value
                passed = (diagnostic['residual'] <= 1e-10 and diagnostic['normalization'] <= 1e-12 and diagnostic['bound_distance'] > 1e-4 and diagnostic['collision_error'] <= 1e-7 and diagnostic['radiation_error'] <= 1e-7)
                assert row['passed'] == passed
                actual = np.loadtxt(raw/f'{key}.csv', delimiter=',', skiprows=3)
                assert actual.shape == (cells, 7)
                for field, value in compare(expected, actual, baseline['escaped'], row['escaped']).items(): assert row[field] == value
        for mode in ['compact', 'preconditioned']:
            selected = [r for r in rows if (r['tau'], r['cells'], r['mode']) == (tau, cells, mode)]
            assert case['methods'][mode] == dict(medianSeconds=statistics.median(r['elapsedSeconds'] for r in selected), medianPeakRSSBytes=statistics.median(r['peakRSSBytes'] for r in selected), maximumPeakRSSBytes=max(r['peakRSSBytes'] for r in selected))
        assert case['medianSpeedRatio'] == case['methods']['compact']['medianSeconds']/case['methods']['preconditioned']['medianSeconds']
    assert [(c['tau'], c['cells']) for c in summary['cases']] == [(1000., 128), (100000., 128), (1000., 512), (100000., 512)]
    assert cursor == 56
    assert set(manifest) == required_files
    print(f"Verified 169 raw identities, 56 exact inputs, method order, output comparisons, and medians. Passing: {summary['passingCalls']}/56.")


if __name__ == '__main__':
    verify(*map(Path, sys.argv[1:]))

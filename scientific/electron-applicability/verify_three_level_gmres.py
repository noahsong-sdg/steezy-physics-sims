"""Verify retained inputs, identities, and all Newton–GMRES replay comparisons."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from check_three_level_direct_spatial import compare


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__ == '__main__':
    summary_path, raw, archive, executable = map(Path, sys.argv[1:])
    summary = json.loads(summary_path.read_text())
    assert digest(executable) == summary['executableSHA256']
    base = summary_path.parent
    private = Path('/Users/noahs/Developer/plasma-private-data')
    studies = [('summary.json', 'three-level-native-20261130', 108),
               ('spatial-summary.json', 'three-level-native-spatial-20261130', 64),
               ('fine-spatial-summary.json', 'three-level-fine-spatial-20261130', 36),
               ('finer-spatial-summary.json', 'three-level-finer-spatial-20261130', 36)]
    assert digest(raw/'manifest.json') == summary['rawManifestSHA256']
    manifest = json.loads((raw/'manifest.json').read_text())
    assert len(manifest) == 733
    for name, expected in manifest.items():
        assert digest(raw/name) == expected, name
    for name, expected in summary['sourceSHA256'].items():
        assert digest(archive/name) == expected, name
    for name, expected in summary['runnerSHA256'].items():
        assert digest(Path(__file__).with_name(name)) == expected, name
    rows = summary['calls']
    assert rows == [json.loads(line) for line in (raw/'calls.jsonl').read_text().splitlines()]
    assert summary['callCount'] == len(rows) == 244
    assert summary['passingCalls'] == sum(r['comparisonPassed'] for r in rows)
    cursor = 0
    for study, directory, count in studies:
        assert digest(base/study) == summary['baselineSHA256'][study]
        previous = json.loads((base/study).read_text())
        old_raw = private/directory
        assert digest(old_raw/'manifest.json') == previous['rawManifestSHA256']
        for name, expected in json.loads((old_raw/'manifest.json').read_text()).items():
            assert digest(old_raw/name) == expected, name
        old_calls = previous.get('steps', previous.get('calls'))
        assert len(old_calls) == count
        for old in old_calls:
            row = rows[cursor]
            cursor += 1
            assert row['study'] == study
            for key in ('tau', 'theta', 'q'):
                assert row[key] == old[key]
            name = '-'.join(str(old[k]) for k in ('tau', 'theta', 'q'))
            if 'cells' in old:
                name += '-' + '-'.join(str(old[k]) for k in ('cells', 'angles', 'frequencies'))
            target = f'{study}-{name}'
            assert (raw/f'{target}.in').read_bytes() == (old_raw/f'{name}.in').read_bytes()
            if row['returnCode'] != 0:
                assert not row['passed'] and not row['comparisonPassed']
                continue
            lines = (raw/f'{target}.csv').read_text().splitlines()
            diagnostic = dict(zip(lines[0].split(','), map(float, lines[1].split(','))))
            for key, value in diagnostic.items():
                assert value == row[key], (target, key)
            passed = (row['peakRSSBytes'] is not None and diagnostic['residual'] <= 1e-10
                      and diagnostic['normalization'] <= 1e-12 and diagnostic['bound_distance'] > 1e-4
                      and diagnostic['collision_error'] <= 1e-7 and diagnostic['radiation_error'] <= 1e-7)
            assert row['passed'] == passed
            actual = np.loadtxt(raw/f'{target}.csv', delimiter=',', skiprows=3)
            assert actual.shape == (row['cells'], 7) and np.isfinite(actual).all()
            if passed:
                expected = np.loadtxt(old_raw/f'{name}.csv', delimiter=',', skiprows=3)
                for key, value in compare(expected, actual, old['escaped'], row['escaped']).items():
                    assert row[key] == value, (target, key)
    assert cursor == 244
    print(f"Verified 733 raw hashes, all source/helper identities, four baselines, 244 inputs, and every available output comparison. Passing: {summary['passingCalls']}/244.")

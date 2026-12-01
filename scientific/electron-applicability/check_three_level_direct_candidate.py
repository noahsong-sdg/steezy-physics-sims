"""Repeat retained eight-cell inputs against a separately archived direct candidate."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from check_three_level_native import native


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__ == '__main__':
    executable, baseline_path, baseline_raw, candidate_sources, output, raw = map(Path, sys.argv[1:])
    baseline = json.loads(baseline_path.read_text())
    assert baseline['attemptedSteps'] == baseline['passingSteps'] == 108
    assert digest(baseline_raw/'manifest.json') == baseline['rawManifestSHA256']
    for name, expected in json.loads((baseline_raw/'manifest.json').read_text()).items():
        assert digest(baseline_raw/name) == expected, name
    raw.mkdir(exist_ok=False)
    rows = []
    for old in baseline['steps']:
        name = f"{old['tau']}-{old['theta']}-{old['q']}"
        payload = (baseline_raw/f'{name}.in').read_text()
        initial = np.fromstring(payload.split('\n', 1)[1], sep=' ')
        initial = initial if len(initial) else None
        sent, result, row, state = native(executable.resolve(), old['tau'], old['theta'], old['q'], initial)
        assert sent == payload, 'Changed retained input'
        (raw/f'{name}.in').write_text(sent)
        (raw/f'{name}.csv').write_text(result.stdout)
        (raw/f'{name}.time.txt').write_text(result.stderr)
        row['comparisonPassed'] = False
        if row['passed']:
            expected = np.loadtxt(baseline_raw/f'{name}.csv', delimiter=',', skiprows=3)
            row['populationError'] = float(np.max(abs(state[:, 2:5]-expected[:, 2:5])))
            row['escapedPowerError'] = abs(row['escaped']/old['escaped']-1)
            row['comparisonPassed'] = row['populationError'] <= 1e-6 and row['escapedPowerError'] <= 1e-5
        rows.append(row)
        with (raw/'calls.jsonl').open('a') as stream:
            stream.write(json.dumps(row)+'\n')
        print(json.dumps(row), flush=True)
    sources = ('three_level_transfer.rs', 'slab_direct.rs', 'two_level_transfer.rs', 'slab_escape.rs', 'slab_mesh.rs')
    manifest = {p.name: digest(p) for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest, indent=2)+'\n')
    summary = dict(caseCount=len(rows), passingCases=sum(r['comparisonPassed'] for r in rows), cases=rows,
                   baselineSHA256=digest(baseline_path), rawManifestSHA256=digest(raw/'manifest.json'),
                   executableSHA256=digest(executable), runnerSHA256=digest(Path(__file__)),
                   candidateSourceSHA256={name: digest(candidate_sources/name) for name in sources},
                   physicalValidation=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    sys.exit(0 if len(rows) == 108 and all(r['comparisonPassed'] for r in rows) else 1)

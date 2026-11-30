"""Replay completed dense spatial calls with a separately archived candidate."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from check_three_level_native import native


def compare(expected, actual, old, new):
    if expected.shape != actual.shape or expected.ndim != 2 or expected.shape[1] != 7:
        raise ValueError('Mismatched solved-state shape')
    if not np.isfinite(expected).all() or not np.isfinite(actual).all():
        raise ValueError('Nonfinite solved state')
    if not np.array_equal(expected[:, :2], actual[:, :2]):
        raise ValueError('Changed physical mesh')
    if not np.isfinite(old) or old <= 0 or not np.isfinite(new) or new <= 0:
        raise ValueError('Require finite positive escaped power')
    population = float(np.max(abs(expected[:, 2:5]-actual[:, 2:5])))
    power = abs(new/old-1)
    return dict(populationError=population, escapedPowerError=power,
                comparisonPassed=population <= 1e-6 and power <= 1e-5)


if __name__ == '__main__':
    executable, baseline_path, baseline_raw, candidate_sources, output, raw = map(Path, sys.argv[1:])
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    baseline = json.loads(baseline_path.read_text())
    if baseline['caseCount'] != 16 or len(baseline['calls']) != 64:
        raise ValueError('Require all sixteen cases and 64 spatial/quadrature calls')
    if digest(baseline_raw/'manifest.json') != baseline['rawManifestSHA256']:
        raise ValueError('Changed baseline manifest')
    for name, expected in json.loads((baseline_raw/'manifest.json').read_text()).items():
        if digest(baseline_raw/name) != expected:
            raise ValueError(f'Changed baseline artifact: {name}')
    raw.mkdir(exist_ok=False)
    rows = []
    for old in baseline['calls']:
        tau, theta, q, cells, angles, frequencies = (old[k] for k in ('tau','theta','q','cells','angles','frequencies'))
        name = f'{tau}-{theta}-{q}-{cells}-{angles}-{frequencies}'
        payload = (baseline_raw/f'{name}.in').read_text()
        initial = np.fromstring(payload.split('\n', 1)[1], sep=' ')
        sent, result, row, state = native(executable.resolve(), tau, theta, q, initial, cells=cells, angles=angles, frequencies=frequencies)
        if sent != payload:
            raise ValueError('Changed retained input')
        for suffix, text in (('in',sent),('csv',result.stdout),('time.txt',result.stderr)):
            (raw/f'{name}.{suffix}').write_text(text)
        row.update(cells=cells, angles=angles, frequencies=frequencies, comparisonPassed=False)
        if row['passed'] and old['passed']:
            expected = np.loadtxt(baseline_raw/f'{name}.csv', delimiter=',', skiprows=3)
            row.update(compare(expected, state, old['escaped'], row['escaped']))
        rows.append(row)
        with (raw/'calls.jsonl').open('a') as stream:
            stream.write(json.dumps(row)+'\n')
        print(json.dumps(row), flush=True)
    (raw/'manifest.json').write_text(json.dumps({p.name:digest(p) for p in sorted(raw.iterdir())},indent=2)+'\n')
    sources = ('three_level_transfer.rs','slab_direct.rs','two_level_transfer.rs','slab_escape.rs','slab_mesh.rs')
    summary = dict(callCount=len(rows),passingCalls=sum(r['comparisonPassed'] for r in rows),calls=rows,
                   baselineSHA256=digest(baseline_path),rawManifestSHA256=digest(raw/'manifest.json'),
                   executableSHA256=digest(executable),runnerSHA256=digest(Path(__file__)),
                   candidateSourceSHA256={s:digest(candidate_sources/s) for s in sources},
                   physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==64 and all(r['comparisonPassed'] for r in rows) else 1)

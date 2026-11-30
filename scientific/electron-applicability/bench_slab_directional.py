"""Run the prospectively declared formal-field component benchmark."""
import hashlib
import json
from pathlib import Path
import re
import statistics
import subprocess
import sys
import time


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__ == '__main__':
    executable, raw, output = map(Path, sys.argv[1:])
    executable = executable.resolve()
    sources = [Path(__file__), *(Path(__file__).with_name(n) for n in (
        'bench_slab_directional.rs', 'slab_directional.rs', 'slab_tangent.rs', 'slab_escape.rs'))]
    identities = {p.name: digest(p) for p in sources}
    binary = digest(executable)
    raw.mkdir(exist_ok=False)
    calls = []
    def run(mode, n, label):
        command = ['/usr/bin/time', '-l', str(executable), mode, str(n)]
        start = time.monotonic()
        result = subprocess.run(command, capture_output=True, text=True)
        elapsed = time.monotonic() - start
        (raw / f'{label}.json').write_text(json.dumps(command) + '\n')
        (raw / f'{label}.stdout').write_text(result.stdout)
        (raw / f'{label}.time.txt').write_text(result.stderr)
        if result.returncode:
            raise RuntimeError(f'{label} failed: {result.returncode}')
        values = [float(v) for v in result.stdout.splitlines()[-1].split(',')]
        rss = int(re.search(r'(\d+)\s+maximum resident set size', result.stderr)[1])
        return dict(mode=mode, cells=n, elapsedSeconds=elapsed, peakRSSBytes=rss, values=values)
    preflight = []
    for n in (128, 512, 2048):
        reference = run('preflight', n, f'preflight-{n}')
        preflight.append(reference)
        for pair in range(7):
            for mode in (('full', 'directional') if pair % 2 == 0 else ('directional', 'full')):
                row = run(mode, n, f'{n}-{pair}-{mode}')
                row['pair'] = pair
                differences = [abs(a-b) for a,b in zip(row['values'], reference['values'])]
                row['passed'] = len(differences) == 4 and all(
                    value <= limit for value,limit in zip(differences, (2e-14,2e-12,2e-14,2e-12)))
                calls.append(row)
                print(json.dumps(row), flush=True)
                if not row['passed']:
                    raise RuntimeError('Timed output differs from preflight')
    if any(digest(p) != identities[p.name] for p in sources) or digest(executable) != binary:
        raise RuntimeError('Source or executable changed')
    rows = []
    for n in (128, 512, 2048):
        row = dict(cells=n)
        for mode in ('full', 'directional'):
            selected = [c for c in calls if c['cells'] == n and c['mode'] == mode]
            row[mode] = dict(medianSeconds=statistics.median(c['elapsedSeconds'] for c in selected),
                             medianPeakRSSBytes=statistics.median(c['peakRSSBytes'] for c in selected))
        row['speedRatio'] = row['full']['medianSeconds'] / row['directional']['medianSeconds']
        rows.append(row)
    manifest = {p.name:digest(p) for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest, indent=2)+'\n')
    summary = dict(callCount=len(calls), passingCalls=sum(c['passed'] for c in calls),
                   preflight=preflight, cases=rows, calls=calls, sourceSHA256=identities,
                   executableSHA256=binary, rawManifestSHA256=digest(raw/'manifest.json'),
                   coupledSolverQualified=False, physicalValidation=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')

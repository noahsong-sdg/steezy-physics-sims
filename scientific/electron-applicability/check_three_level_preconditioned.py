"""Replay retained coupled inputs with the separate block-preconditioned Newton–GMRES candidate."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from check_three_level_native import native
from check_three_level_direct_spatial import compare


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__ == '__main__':
    executable, sources, output, raw = map(Path, sys.argv[1:5])
    base = Path('docs/reviews/graduate-three-level-native-20261130')
    private = Path('/Users/noahs/Developer/plasma-private-data')
    studies = [('summary.json', 'three-level-native-20261130', 108),
               ('spatial-summary.json', 'three-level-native-spatial-20261130', 64),
               ('fine-spatial-summary.json', 'three-level-fine-spatial-20261130', 36),
               ('finer-spatial-summary.json', 'three-level-finer-spatial-20261130', 36)]
    source_hashes = {p.name: digest(p) for p in sorted(sources.glob('*.rs'))}
    required = {'three_level_transfer.rs', 'three_level_jacobian.rs', 'slab_tangent.rs',
                'slab_direct.rs', 'two_level_transfer.rs', 'slab_escape.rs', 'slab_mesh.rs',
                'gmres.rs', 'three_level_directional.rs', 'slab_directional.rs',
                'three_level_blocks.rs', 'slab_local.rs', 'block_inverse.rs'}
    if set(source_hashes) != required:
        raise ValueError('Incomplete candidate source archive')
    executable_hash = digest(executable)
    helpers = [Path(__file__), Path(__file__).with_name('check_three_level_native.py'),
               Path(__file__).with_name('check_three_level_direct_spatial.py')]
    helper_hashes = {p.name: digest(p) for p in helpers}
    baselines = []
    for summary_name, directory_name, count in studies:
        summary_path = base / summary_name
        previous = json.loads(summary_path.read_text())
        directory = private / directory_name
        if digest(directory/'manifest.json') != previous['rawManifestSHA256']:
            raise ValueError('Changed baseline manifest')
        for name, expected in json.loads((directory/'manifest.json').read_text()).items():
            if digest(directory/name) != expected:
                raise ValueError(f'Changed baseline artifact: {name}')
        calls = previous.get('steps', previous.get('calls'))
        if len(calls) != count or not all(c['passed'] for c in calls):
            raise ValueError('Incomplete balanced baseline')
        baselines.append((summary_name, summary_path, directory, calls))
    raw.mkdir(exist_ok=False)
    rows = []
    for study, summary_path, directory, calls in baselines:
        for old in calls:
            tau, theta, q = (old[k] for k in ('tau', 'theta', 'q'))
            cells, angles, frequencies = (old.get(k, d) for k, d in
                                          (('cells', 8), ('angles', 64), ('frequencies', 128)))
            name = f'{tau}-{theta}-{q}'
            explicit = 'cells' in old
            if explicit:
                name += f'-{cells}-{angles}-{frequencies}'
            payload = (directory/f'{name}.in').read_text()
            initial = np.fromstring(payload.split('\n', 1)[1], sep=' ')
            sent, result, row, state = native(executable.resolve(), tau, theta, q,
                initial if len(initial) else None, angles=angles, frequencies=frequencies,
                **({'cells': cells} if explicit else {}))
            if sent != payload:
                raise ValueError('Changed retained input')
            target = f'{study}-{name}'
            for suffix, text in (('in', sent), ('csv', result.stdout), ('time.txt', result.stderr)):
                (raw/f'{target}.{suffix}').write_text(text)
            row.update(study=study, cells=cells, angles=angles, frequencies=frequencies,
                       comparisonPassed=False)
            if row['passed']:
                expected = np.loadtxt(directory/f'{name}.csv', delimiter=',', skiprows=3)
                row.update(compare(expected, state, old['escaped'], row['escaped']))
            rows.append(row)
            with (raw/'calls.jsonl').open('a') as stream:
                stream.write(json.dumps(row)+'\n')
            print(json.dumps(row), flush=True)
    if digest(executable) != executable_hash or any(digest(sources/n) != h for n, h in source_hashes.items()):
        raise ValueError('Candidate changed during campaign')
    if any(digest(p) != helper_hashes[p.name] for p in helpers):
        raise ValueError('Replay helper changed')
    (raw/'manifest.json').write_text(json.dumps({p.name: digest(p) for p in sorted(raw.iterdir())}, indent=2)+'\n')
    summary = dict(callCount=len(rows), passingCalls=sum(r['comparisonPassed'] for r in rows), calls=rows,
        baselineSHA256={name: digest(path) for name, path, _, _ in baselines},
        sourceSHA256=source_hashes, executableSHA256=executable_hash,
        runnerSHA256=helper_hashes, rawManifestSHA256=digest(raw/'manifest.json'),
        compileFlag='--cfg newton_gmres --cfg block_preconditioner', physicalValidation=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    sys.exit(0 if len(rows) == 244 and all(r['comparisonPassed'] for r in rows) else 1)

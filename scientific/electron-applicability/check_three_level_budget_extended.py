"""Replay the eighteen declared extended inputs with the qualified budget candidate."""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from check_three_level_native import native
from check_three_level_direct_spatial import compare
from check_three_level_preconditioned import digest


BASE = Path('docs/reviews/graduate-three-level-native-20261130')
PRIVATE = Path('/Users/noahs/Developer/plasma-private-data')


def require_replay(summary):
    if (summary.get('callCount') != 244 or summary.get('passingCalls') != 244
            or len(summary.get('calls', [])) != 244
            or not all(c.get('comparisonPassed') and c.get('passed') for c in summary['calls'])
            or summary.get('physicalValidation') is not False
            or summary.get('appIntegrationAllowed') is not False):
        raise ValueError('Require complete, bounded 244-input qualification')


def checked_manifest(directory, expected):
    if digest(directory/'manifest.json') != expected:
        raise ValueError('Changed prerequisite manifest')
    for name, value in json.loads((directory/'manifest.json').read_text()).items():
        if digest(directory/name) != value:
            raise ValueError(f'Changed prerequisite artifact: {name}')


def prepare(executable, sources):
    replay_path = BASE/'gmres-budget-replay-summary.json'
    replay = json.loads(replay_path.read_text())
    require_replay(replay)
    subprocess.run([sys.executable, str(Path(__file__).with_name('verify_three_level_gmres.py')),
                    str(replay_path), str(PRIVATE/'three-level-gmres-budget-replay-20261130'),
                    str(sources), str(executable)], check=True)
    inventory_path = BASE/'gmres-budget-extended-inputs.json'
    inventory = json.loads(inventory_path.read_text())
    if (inventory['callCount'], inventory['balancedComparisons'], inventory['failureRegressions']) != (18, 17, 1):
        raise ValueError('Incomplete extended input inventory')
    baseline_path = BASE/'extended-spatial-summary.json'
    budget_path = BASE/'gmres-budget-summary.json'
    if (digest(baseline_path) != inventory['baselineSummarySHA256']
            or digest(budget_path) != inventory['budgetSummarySHA256']):
        raise ValueError('Changed extended reference summary')
    baseline = json.loads(baseline_path.read_text())
    budget = json.loads(budget_path.read_text())
    old_raw = PRIVATE/'three-level-extended-spatial-20261130'
    budget_raw = PRIVATE/'three-level-gmres-budget-20261130'
    checked_manifest(old_raw, baseline['rawManifestSHA256'])
    checked_manifest(budget_raw, budget['rawManifestSHA256'])
    if len(baseline['calls']) != 18 or len(inventory['calls']) != 18:
        raise ValueError('Require every extended call')
    prepared = []
    for index, (entry, old) in enumerate(zip(inventory['calls'], baseline['calls'])):
        parameters = {k: old[k] for k in ('tau', 'theta', 'q', 'cells', 'angles', 'frequencies')}
        name = '-'.join(str(v) for v in parameters.values())
        input_path = old_raw/f'{name}.in'
        reference = old_raw/f'{name}.csv' if old['passed'] else budget_raw/'replay.stdout'
        escaped = old['escaped'] if old['passed'] else budget['diagnostics']['escaped']
        kind = 'balanced-extended' if old['passed'] else 'successful-budget-regression'
        if (entry['index'] != index or entry['parameters'] != parameters
                or entry['originalReturnCode'] != old['returnCode'] or entry['referenceKind'] != kind
                or digest(input_path) != entry['inputSHA256']
                or digest(reference) != entry['referenceSHA256'] or escaped != entry['referenceEscapedPower']):
            raise ValueError('Changed declared input or comparison target')
        if not old['passed'] and (not budget['passed'] or budget['returnCode'] != 0
                                  or digest(input_path) != budget['inputSHA256']):
            raise ValueError('Unqualified failure-regression reference')
        prepared.append((entry, input_path, reference))
    return replay, inventory_path, prepared


def run(executable, sources, output, raw):
    executable = executable.resolve()
    replay, inventory_path, prepared = prepare(executable, sources)
    prerequisite_paths = [inventory_path, BASE/'gmres-budget-replay-summary.json',
                          BASE/'extended-spatial-summary.json', BASE/'gmres-budget-summary.json']
    prerequisite_hashes = {p.name: digest(p) for p in prerequisite_paths}
    helpers = [Path(__file__), Path(__file__).with_name('check_three_level_native.py'),
               Path(__file__).with_name('check_three_level_direct_spatial.py'),
               Path(__file__).with_name('check_three_level_preconditioned.py')]
    identities = {p.name: digest(p) for p in helpers}
    raw.mkdir(exist_ok=False)
    rows = []
    for entry, input_path, reference in prepared:
        parameters = entry['parameters']
        payload = input_path.read_text()
        initial = np.fromstring(payload.split('\n', 1)[1], sep=' ')
        sent, result, row, state = native(executable, initial=initial, **parameters)
        if sent != payload:
            raise ValueError('Changed exact extended input')
        name = str(entry['index'])
        for suffix, text in [('in', sent), ('csv', result.stdout), ('time.txt', result.stderr)]:
            (raw/f'{name}.{suffix}').write_text(text)
        row.update(index=entry['index'], **{k: parameters[k] for k in ('cells', 'angles', 'frequencies')},
                   referenceKind=entry['referenceKind'], comparisonPassed=False)
        if row['passed']:
            expected = np.loadtxt(reference, delimiter=',', skiprows=3)
            row.update(compare(expected, state, entry['referenceEscapedPower'], row['escaped']))
        rows.append(row)
        with (raw/'calls.jsonl').open('a') as stream:
            stream.write(json.dumps(row)+'\n')
        print(json.dumps(row), flush=True)
    if digest(executable) != replay['executableSHA256']:
        raise ValueError('Candidate executable changed')
    for name, value in replay['sourceSHA256'].items():
        if digest(sources/name) != value:
            raise ValueError('Candidate source changed')
    if any(digest(p) != identities[p.name] for p in helpers):
        raise ValueError('Replay helper changed')
    if any(digest(p) != prerequisite_hashes[p.name] for p in prerequisite_paths):
        raise ValueError('Replay prerequisite changed')
    for entry, input_path, reference in prepared:
        if digest(input_path) != entry['inputSHA256'] or digest(reference) != entry['referenceSHA256']:
            raise ValueError('Retained input or reference changed during replay')
    (raw/'manifest.json').write_text(json.dumps({p.name: digest(p) for p in sorted(raw.iterdir())}, indent=2)+'\n')
    summary = dict(callCount=len(rows), passingCalls=sum(c['comparisonPassed'] for c in rows), calls=rows,
                   inventorySHA256=digest(inventory_path), qualificationSHA256=digest(BASE/'gmres-budget-replay-summary.json'),
                   sourceSHA256=replay['sourceSHA256'], executableSHA256=replay['executableSHA256'],
                   runnerSHA256=identities, rawManifestSHA256=digest(raw/'manifest.json'),
                   physicalValidation=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    return 0 if len(rows) == 18 and all(c['comparisonPassed'] for c in rows) else 1


if __name__ == '__main__':
    sys.exit(run(*map(Path, sys.argv[1:])))

"""Extend failed precision cases without changing historical receipts."""
from concurrent.futures import ProcessPoolExecutor
import json
import os
from pathlib import Path
import sys
from activation_response_closure import ROOT, run, sha, verify


def worker(task):
    backing, depth, seed, folder, batches = task
    os.environ.update(FI_PROVIDER='tcp;ofi_rxm', FI_TCP_IFACE='en0')
    path = Path(folder)/f'{backing}-d{depth}-s{seed}-windows'
    result = run(backing, depth, seed, 10000, 'windows', path, batches=batches)
    return dict(backing=backing, depth=depth, seed=seed, mode='windows', path=str(path/'result.json'),
        sha256=sha(path/'result.json'), precisionPassed=result['precisionPassed'], responsePassed=result['responsePassed'])


def main(folder, batches=320, parent=None):
    base = Path(parent) if parent else ROOT/'output/graduate-activation-response-extension-20261130'
    if batches not in (320, 640):
        raise ValueError('Use a declared fresh extension stage.')
    campaign = json.loads((base/'campaign.json').read_text())
    audit = json.loads((base/'audit.json').read_text())
    if not campaign['complete'] or not all(c['passed'] for c in audit['comparisons']):
        raise ValueError('Resolve compatibility failures before a precision extension.')
    if not all(r['responsePassed'] for r in audit['runs']):
        raise ValueError('Resolve response failures before a precision extension.')
    selected = [r for r in campaign['runs'] if r['mode'] == 'windows' and not r['precisionPassed']]
    if not selected:
        raise ValueError('No failed precision cases require an extension.')
    original = str(Path(__file__).with_name('activation_response_closure.py').resolve())
    archived = base/'source-snapshots/activation_response_closure.py'
    if sha(archived) != campaign['dependencies'][original]:
        raise ValueError('The archived source does not match the original receipt.')
    dependencies = {p: h for p, h in campaign['dependencies'].items() if p != original}
    dependencies[str(archived)] = campaign['dependencies'][original]
    paths = [Path(original), Path(__file__), base/'campaign.json', base/'audit.json',
        ROOT/'docs/requirements/studies/S-02-RESPONSE-FRESH-EXTENSION.md',
        ROOT/'output/graduate-activation-restart-pilot-20261130/restart-audit.json']
    dependencies.update({str(p): sha(p) for p in paths})
    verify(dependencies)
    folder = Path(folder).resolve(); folder.mkdir(exist_ok=False)
    result = dict(status='RUNNING', complete=False, qualified=False, appIntegrationAllowed=False,
        dependencies=dependencies, baseCampaign=str(base/'campaign.json'), selectedCases=selected,
        historicalSources={original: dict(path=str(archived), sha256=sha(archived))},
        extensionBatches=batches, particlesPerBatch=10000, runs=list(campaign['runs']))
    path = folder/'campaign.json'
    path.write_text(json.dumps(result, indent=2)+'\n')
    tasks = [(r['backing'], r['depth'], r['seed'], str(folder), batches) for r in selected]
    try:
        with ProcessPoolExecutor(max_workers=2) as pool:
            for row in pool.map(worker, tasks):
                key = tuple(row[k] for k in ('backing', 'depth', 'seed', 'mode'))
                result['runs'] = [r for r in result['runs'] if tuple(r[k] for k in ('backing', 'depth', 'seed', 'mode')) != key]+[row]
                path.write_text(json.dumps(result, indent=2)+'\n')
    except Exception as error:
        result.update(status='NATIVE_OR_RECEIPT_FAILURE', error=str(error))
        path.write_text(json.dumps(result, indent=2)+'\n'); raise
    verify(dependencies)
    result.update(status='COMPLETE_REQUIRES_AUDIT', complete=True)
    path.write_text(json.dumps(result, indent=2)+'\n')


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv)>2 else 320, sys.argv[3] if len(sys.argv)>3 else None)

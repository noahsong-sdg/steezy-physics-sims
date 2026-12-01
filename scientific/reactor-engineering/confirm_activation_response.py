"""Retain a declared independent stage and every native exit."""
from concurrent.futures import ProcessPoolExecutor
import json
import os
from pathlib import Path
import sys
from activation_response_closure import ROOT, STACK, run, verify, sha


def worker(task):
    backing, depth, seed, mode, particles, output = task
    folder = Path(output)/f'{backing}-d{depth}-s{seed}-{mode}'
    os.environ.update(FI_PROVIDER='tcp;ofi_rxm', FI_TCP_IFACE='en0')
    result = run(backing, depth, seed, particles, mode, folder)
    return dict(backing=backing, depth=depth, seed=seed, mode=mode, path=str(folder/'result.json'),
        sha256=sha(folder/'result.json'), precisionPassed=result['precisionPassed'], responsePassed=result['responsePassed'])


def main(folder, particles=10000):
    folder = Path(folder).resolve()
    if particles not in (10000, 40000):
        raise ValueError('Use a declared confirmation or extension count.')
    base = ROOT/'output/graduate-activation-response-closure-20261130'
    pilot = json.loads((base/'pilot-copper-v4/result.json').read_text())
    if not pilot['precisionPassed'] or not pilot['responsePassed']:
        raise ValueError('Require an admitted repeat pilot.')
    previous = json.loads((ROOT/'output/graduate-stratified-activation-spectra-20261130/campaign.json').read_text())
    verify(previous['dependencies'])
    paths = [Path(__file__), Path(__file__).with_name('activation_response_closure.py'),
        base/'pilot-copper-v4/result.json', ROOT/'docs/requirements/studies/S-02-RESPONSE-CONFIRMATION.md',
        ROOT/'docs/requirements/studies/S-02-BOUNDED-RESPONSE-CLOSURE.md',
        STACK/'cardinal/contrib/openmc/src/weight_windows.cpp']
    dependencies = dict(previous['dependencies']); dependencies.update({str(p): sha(p) for p in paths})
    folder.mkdir(exist_ok=False)
    result = dict(status='RUNNING', complete=False, qualified=False, appIntegrationAllowed=False,
        particlesPerBatch=particles, batches=40, environment={'FI_PROVIDER': 'tcp;ofi_rxm', 'FI_TCP_IFACE': 'en0'},
        dependencies=dependencies, runs=[])
    path = folder/'campaign.json'
    path.write_text(json.dumps(result, indent=2)+'\n')
    tasks = [(b, d, s, 'windows', particles, str(folder)) for b in ('copper', 'stainless316')
        for d in (16, 32) for s in (505, 606)]
    tasks += [(b, 16, s, 'analogue', particles, str(folder)) for b in ('copper', 'stainless316') for s in (505, 606)]
    try:
        with ProcessPoolExecutor(max_workers=2) as pool:
            for row in pool.map(worker, tasks):
                result['runs'].append(row); path.write_text(json.dumps(result, indent=2)+'\n')
    except Exception as error:
        result.update(status='NATIVE_OR_RECEIPT_FAILURE', error=str(error))
        path.write_text(json.dumps(result, indent=2)+'\n')
        raise
    verify(dependencies)
    result.update(status='COMPLETE_REQUIRES_AUDIT', complete=True)
    path.write_text(json.dumps(result, indent=2)+'\n')


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 10000)

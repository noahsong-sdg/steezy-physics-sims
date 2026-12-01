"""Retain native exits and process-memory samples for inventory transport."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from current_inventory_transport import ROOT, sha, verify


def worker(task):
    backing, seed, particles, batches, output = task
    folder = Path(output)/f'{backing}-s{seed}'
    command = [sys.executable, str(Path(__file__).with_name('current_inventory_transport.py')), backing,
        str(seed), str(particles), str(batches), str(folder)]
    environment = dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1')
    samples = []
    with (Path(output)/f'{backing}-s{seed}.log').open('w') as log:
        process = subprocess.Popen(command, env=environment, stdout=log, stderr=subprocess.STDOUT)
        while process.poll() is None:
            rows = subprocess.check_output(['ps', '-axo', 'pid=,ppid=,rss=,comm='], text=True)
            for row in rows.splitlines():
                fields = row.split(None, 3)
                if len(fields)==4 and int(fields[1])==process.pid and fields[3].endswith('/openmc'):
                    samples.append(dict(pid=int(fields[0]), rssKiB=int(fields[2])))
            time.sleep(1)
    receipt = dict(command=command, exitCode=process.returncode, sampledMemory=samples)
    (Path(output)/f'{backing}-s{seed}-exit.json').write_text(json.dumps(receipt, indent=2)+'\n')
    if process.returncode:
        raise RuntimeError(f'Native transport wrapper failed: {folder}')
    return dict(backing=backing, seed=seed, path=str(folder/'activation.json'), sha256=sha(folder/'activation.json'),
        result=str(folder/'result.json'), resultSHA256=sha(folder/'result.json'), exitReceipt=str(Path(output)/f'{backing}-s{seed}-exit.json'))


def main(folder, pilot=False):
    folder=Path(folder).resolve();folder.mkdir(exist_ok=False)
    paths=[Path(__file__),Path(__file__).with_name('current_inventory_transport.py'),
        ROOT/'docs/requirements/studies/S-02-CURRENT-INVENTORY.md']
    dependencies={str(p):sha(p) for p in paths}
    result=dict(complete=False,qualified=False,appIntegrationAllowed=False,pilot=pilot,dependencies=dependencies,runs=[])
    path=folder/'campaign.json';path.write_text(json.dumps(result,indent=2)+'\n')
    tasks=[(b,s,500 if pilot else 10000,40 if pilot else 160,str(folder)) for b in ('copper','stainless316') for s in ((909,) if pilot else (707,808))]
    with ThreadPoolExecutor(max_workers=2) as pool:
        for row in pool.map(worker,tasks):
            result['runs'].append(row);path.write_text(json.dumps(result,indent=2)+'\n')
    verify(dependencies)
    result['complete']=True;path.write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':
    main(sys.argv[1], '--pilot' in sys.argv[2:])

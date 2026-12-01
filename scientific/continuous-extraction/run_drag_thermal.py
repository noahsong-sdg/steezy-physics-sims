"""Preserve the native drag-return study and its legacy thermal control."""
import hashlib
import json
from pathlib import Path
import resource
import subprocess
import time

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-end-loss-20261130'


def run():
    receipt=OUT/'thermal-run.json'
    if receipt.exists():
        raise ValueError('Preserve the existing thermal run.')
    paths=[Path(__file__),ROOT/'docs/requirements/studies/S-01-DRAG-THERMAL.md',
           ROOT/'docs/requirements/studies/S-01-DRAG-THERMAL-ENDPOINT.md',
           ROOT/'output/graduate-open-thermal-20261129/results.csv',OUT/'thermal',OUT/'drag-thermal']
    paths += [ROOT/'scientific/continuous-extraction'/name for name in
              ('drag_thermal.rs','thermal.rs','coupled.rs','reference.rs')]
    result=dict(status='RUNNING',sha256={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    receipt.write_text(json.dumps(result,indent=2)+'\n')
    start=time.monotonic()
    for binary,name in [('thermal','thermal-baseline.csv'),('drag-thermal','drag-thermal.csv')]:
        with (OUT/name).open('x') as stream,(OUT/(name+'.stderr')).open('x') as error:
            child=subprocess.run([str(OUT/binary)],stdout=stream,stderr=error,check=False)
        if child.returncode:
            result.update(status='RUN_FAILED',failed_binary=binary,returncode=child.returncode)
            receipt.write_text(json.dumps(result,indent=2)+'\n')
            raise RuntimeError('Thermal run failed; preserve the output.')
    original=ROOT/'output/graduate-open-thermal-20261129/results.csv'
    identical=(OUT/'thermal-baseline.csv').read_bytes()==original.read_bytes()
    result.update(status='RUN_COMPLETE' if identical else 'BASELINE_CHANGED',baseline_byte_identical=identical,
                  elapsed_s=time.monotonic()-start,child_peak_rss_platform_units=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)
    for p in (OUT/'thermal-baseline.csv',OUT/'drag-thermal.csv'):
        result['sha256'][str(p.relative_to(ROOT))]=hashlib.sha256(p.read_bytes()).hexdigest()
    receipt.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='sha256'},indent=2))
    if not identical:
        raise ValueError('The legacy thermal control changed.')


if __name__=='__main__':
    run()

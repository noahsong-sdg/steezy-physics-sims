"""Compare independent native continuation against analytic-kernel populations."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import time
import numpy as np
from check_three_level_continuation import depth_path, REQUESTED


def native(executable,tau,theta,q,initial=None,*,cells=None,angles=64,frequencies=128):
    payload=f'{tau} {theta} {q} {angles} {frequencies}'+(f' {cells}' if cells is not None else '')+'\n'
    if initial is not None:
        payload+=' '.join(f'{v:.17g}' for v in initial)+'\n'
    start=time.monotonic()
    result=subprocess.run(['/usr/bin/time','-l',str(executable)],input=payload,text=True,capture_output=True)
    elapsed=time.monotonic()-start
    peak=re.search(r'(\d+)\s+maximum resident set size',result.stderr)
    row=dict(tau=tau,theta=theta,q=q,returnCode=result.returncode,elapsedSeconds=elapsed,
             peakRSSBytes=int(peak[1]) if peak else None,passed=False)
    state=None
    if result.returncode==0:
        lines=result.stdout.splitlines()
        values=dict(zip(lines[0].split(','),map(float,lines[1].split(','))))
        state=np.array([list(map(float,line.split(','))) for line in lines[3:]])
        if state.shape!=(8 if cells is None else cells,7) or not np.isfinite(state).all() or not all(np.isfinite(list(values.values()))):
            raise ValueError('Invalid native solved-state output')
        row.update(values)
        row['passed']=bool(peak and values['residual']<=1e-10 and values['normalization']<=1e-12
                           and values['bound_distance']>1e-4 and values['collision_error']<=1e-7 and values['radiation_error']<=1e-7)
    return payload,result,row,state


if __name__=='__main__':
    executable,reference,output,raw=map(Path,sys.argv[1:])
    executable=executable.resolve()
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh raw directory')
    rows=[];reference_hashes={}
    for theta in (1.,5.):
        for q in (.001,.1):
            initial=None
            for tau in depth_path():
                payload,result,row,state=native(executable,tau,theta,q,initial)
                name=f'{tau}-{theta}-{q}'
                (raw/f'{name}.in').write_text(payload)
                (raw/f'{name}.csv').write_text(result.stdout)
                (raw/f'{name}.time.txt').write_text(result.stderr)
                if row['passed'] and tau in REQUESTED:
                    path=reference/f'case-{tau}-{theta}-{q}.json'
                    reference_hashes[path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
                    expected=json.loads(path.read_text())
                    if not expected['passed']:
                        raise ValueError('Unaccepted reference')
                    row['populationError']=float(np.max(abs(state[:,2:5]-expected['populations'])))
                    row['escapedPowerError']=abs(row['escaped']/expected['escapedPower']-1)
                    row['comparisonPassed']=row['populationError']<=1e-6 and row['escapedPowerError']<=1e-5
                rows.append(row)
                with (raw/'calls.jsonl').open('a') as stream:
                    stream.write(json.dumps(row)+'\n')
                print(json.dumps(row),flush=True)
                if not row['passed']:
                    break
                initial=state[:,5:7].ravel()
    requested=[r for r in rows if r['tau'] in REQUESTED]
    digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    manifest={p.name:digest(p) for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    sources=('check_three_level_native.py','three_level_transfer.rs','two_level_transfer.rs','slab_escape.rs','slab_mesh.rs','check_three_level_continuation.py')
    summary=dict(caseCount=len(requested),expectedCaseCount=16,passingRequestedCases=sum(r.get('comparisonPassed',False) for r in requested),
                 attemptedSteps=len(rows),passingSteps=sum(r['passed'] for r in rows),cases=requested,steps=rows,
                 referenceSHA256=reference_hashes,rawManifestSHA256=digest(raw/'manifest.json'),executableSHA256=digest(executable),
                 sourceSHA256={name:digest(Path(__file__).with_name(name)) for name in sources},
                 spatialResolutionEstablished=False,coupledQuadratureResolutionEstablished=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(requested)==16 and all(r['passed'] for r in rows) and all(r.get('comparisonPassed',False) for r in requested) else 1)

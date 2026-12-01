"""Coupled angular/frequency refinement of qualified native eight-cell states."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import time
import numpy as np


def parse_state(stdout):
    lines=stdout.splitlines()
    diagnostic=dict(zip(lines[0].split(','),map(float,lines[1].split(','))))
    state=np.array([list(map(float,line.split(','))) for line in lines[3:]])
    if state.shape!=(8,7) or not np.isfinite(state).all() or not np.isfinite(list(diagnostic.values())).all():
        raise ValueError('Invalid native output')
    return diagnostic,state


def compare(high,other):
    d,p=high;other_d,other_p=other
    population=float(np.max(abs(p[:,2:5]-other_p[:,2:5])))
    power=abs(d['escaped']/other_d['escaped']-1)
    return dict(populationChange=population,escapedPowerChange=power,passed=population<=1e-6 and power<=1e-5)


if __name__=='__main__':
    executable,baseline_summary,baseline_raw,output,raw=map(Path,sys.argv[1:])
    executable=executable.resolve()
    digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    baseline=json.loads(baseline_summary.read_text())
    if baseline['caseCount']!=16 or baseline['passingRequestedCases']!=16 or baseline['passingSteps']!=baseline['attemptedSteps']:
        raise ValueError('Require complete accepted native baseline')
    if digest(executable)!=baseline['executableSHA256']:
        raise ValueError('Native executable changed')
    manifest=baseline_raw/'manifest.json'
    if digest(manifest)!=baseline['rawManifestSHA256']:
        raise ValueError('Baseline manifest changed')
    for name,expected in json.loads(manifest.read_text()).items():
        if digest(baseline_raw/name)!=expected:
            raise ValueError(f'Baseline artifact changed: {name}')
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh raw directory')
    rows=[];calls=[]
    for case in baseline['cases']:
        tau,theta,q=(case[k] for k in ('tau','theta','q'))
        name=f'{tau}-{theta}-{q}'
        original=parse_state((baseline_raw/f'{name}.csv').read_text())
        initial=original[1][:,5:7].ravel()
        results={}
        for angles,frequencies in ((128,128),(64,256),(128,256)):
            payload=f'{tau} {theta} {q} {angles} {frequencies}\n'+' '.join(f'{v:.17g}' for v in initial)+'\n'
            start=time.monotonic()
            result=subprocess.run(['/usr/bin/time','-l',str(executable)],input=payload,text=True,capture_output=True)
            elapsed=time.monotonic()-start
            label=f'{name}-{angles}-{frequencies}'
            (raw/f'{label}.in').write_text(payload)
            (raw/f'{label}.csv').write_text(result.stdout)
            (raw/f'{label}.time.txt').write_text(result.stderr)
            peak=re.search(r'(\d+)\s+maximum resident set size',result.stderr)
            call=dict(tau=tau,theta=theta,q=q,angles=angles,frequencies=frequencies,returnCode=result.returncode,
                      elapsedSeconds=elapsed,peakRSSBytes=int(peak[1]) if peak else None,passed=False)
            if result.returncode==0:
                diagnostic,state=parse_state(result.stdout)
                call.update(diagnostic)
                call['passed']=bool(peak and diagnostic['residual']<=1e-10 and diagnostic['normalization']<=1e-12 and diagnostic['bound_distance']>1e-4
                                    and diagnostic['collision_error']<=1e-7 and diagnostic['radiation_error']<=1e-7)
                if call['passed']:
                    results[angles,frequencies]=(diagnostic,state)
            calls.append(call)
            with (raw/'calls.jsonl').open('a') as stream:
                stream.write(json.dumps(call)+'\n')
            print(json.dumps(call),flush=True)
        row=dict(tau=tau,theta=theta,q=q,passed=False)
        if len(results)==3:
            high=results[128,256]
            row.update(combined=compare(high,original),angular=compare(high,results[64,256]),frequency=compare(high,results[128,128]))
            row['passed']=all(row[k]['passed'] for k in ('combined','angular','frequency'))
        rows.append(row)
    manifest={p.name:digest(p) for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    sources=('check_three_level_native_quadrature.py','three_level_transfer.rs','two_level_transfer.rs','slab_escape.rs','slab_mesh.rs')
    summary=dict(caseCount=len(rows),passingCases=sum(r['passed'] for r in rows),callCount=len(calls),passingCalls=sum(c['passed'] for c in calls),
                 cases=rows,calls=calls,baselineSummarySHA256=digest(baseline_summary),baselineManifestSHA256=baseline['rawManifestSHA256'],
                 rawManifestSHA256=digest(raw/'manifest.json'),executableSHA256=digest(executable),
                 sourceSHA256={name:digest(Path(__file__).with_name(name)) for name in sources},
                 spatialResolutionEstablished=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==16 and all(r['passed'] for r in rows) else 1)

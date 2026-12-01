"""Run the declared fine-mesh study sequentially and retain each completed call."""
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import time


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(executable,raw,tau,theta,epsilon,cells,angles,frequencies):
    name=f'surface4-{tau}-{theta}-{epsilon}-{cells}-{angles}-{frequencies}'
    payload=f'{tau} {theta} {epsilon} {cells} {angles} {frequencies} surface4\n'
    start=time.monotonic()
    result=subprocess.run(['/usr/bin/time','-l',str(executable)],input=payload,text=True,capture_output=True,check=True)
    elapsed=time.monotonic()-start
    (raw/f'{name}.csv').write_text(result.stdout)
    (raw/f'{name}.time.txt').write_text(result.stderr)
    peak=re.search(r'(\d+)\s+maximum resident set size',result.stderr)
    if peak is None:
        raise ValueError('Missing native peak resident memory measurement')
    lines=result.stdout.splitlines()
    d=dict(zip(lines[0].split(','),map(float,lines[1].split(','))))
    record=dict(name=name,elapsedSeconds=elapsed,peakRSSBytes=int(peak[1]),**d)
    with (raw/'calls.jsonl').open('a') as stream:
        stream.write(json.dumps(record)+'\n')
    print(json.dumps(record),flush=True)
    return d


if __name__=='__main__':
    executable,prior,output,raw=map(Path,sys.argv[1:])
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a new raw directory to preserve prior run evidence')
    cases=[r for r in csv.DictReader(prior.open()) if r['resolutionPassed']=='False']
    assert len(cases)==7
    rows=[]
    for case in cases:
        tau,theta,epsilon=(float(case[k]) for k in ('tau','theta','epsilon'))
        settings=[(n,32,128) for n in (256,512,1024)]+[(1024,16,128),(1024,32,64)]
        results={s:run(executable.resolve(),raw,tau,theta,epsilon,*s) for s in settings}
        name=f'surface4-{tau}-{theta}-{epsilon}-256-32-128.csv'
        previous=Path('/Users/noahs/Developer/plasma-private-data/two-level-mesh-20261130')/name
        if (raw/name).read_bytes()!=previous.read_bytes():
            raise ValueError(f'Prior output changed: {name}')
        final=results[1024,32,128]
        row=dict(tau=tau,theta=theta,epsilon=epsilon,prior256ByteIdentical=True,
                 nonlinearResidual=max(d['residual'] for d in results.values()),energyError=max(d['energy_error'] for d in results.values()),meanUpper=final['mean_upper'],flux=final['flux'])
        for label,setting in [('spatial',(512,32,128)),('angular',(1024,16,128)),('frequency',(1024,32,64))]:
            comparison=results[setting]
            row[label+'PopulationChange']=abs(final['mean_upper']-comparison['mean_upper'])
            row[label+'FluxChange']=abs(final['flux']/comparison['flux']-1)
        row['numericalPassed']=row['nonlinearResidual']<=1e-9 and row['energyError']<=1e-7
        row['resolutionPassed']=all(row[n+'PopulationChange']<=1e-4 and row[n+'FluxChange']<=1e-3 for n in ('spatial','angular','frequency'))
        rows.append(row)
        with output.with_suffix('.csv').open('w',newline='') as stream:
            writer=csv.DictWriter(stream,fieldnames=list(row),lineterminator='\n')
            writer.writeheader()
            writer.writerows(rows)
    manifest={p.name:digest(p) for p in sorted(raw.iterdir())}
    manifest_path=raw/'manifest.json'
    manifest_path.write_text(json.dumps(manifest,indent=2)+'\n')
    summary=dict(caseCount=len(rows),numericalPassingCases=sum(r['numericalPassed'] for r in rows),resolutionPassingCases=sum(r['resolutionPassed'] for r in rows),rawManifestSHA256=digest(manifest_path),priorCasesSHA256=digest(prior),scriptSHA256=digest(Path(__file__)),executableSHA256=digest(executable),sourceSHA256=digest(Path(__file__).with_name('two_level_transfer.rs')),physicalDeviceValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary),flush=True)
    sys.exit(0 if all(r['numericalPassed'] and r['resolutionPassed'] for r in rows) else 1)

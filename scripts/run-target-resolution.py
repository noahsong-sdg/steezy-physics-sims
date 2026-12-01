"""Refine source depth, output sampling, and coolant cells independently."""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scientific/reactor-engineering'))
from thermal import solve


def run(foundation,output):
    foundation=Path(foundation).resolve();output=Path(output).resolve()
    if output.exists():raise FileExistsError(output)
    output.mkdir(parents=True)
    sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
    record=dict(status='running',qualified=False,appIntegrationAllowed=False,cases=[],comparisons=[],
                gitCommit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),sourceSHA256={})
    sources=[Path(__file__).resolve(),ROOT/'scripts/export-engineering-run.ts',
             *sorted((ROOT/'scientific/reactor-engineering').glob('*.py')),
             *sorted((ROOT/'src').glob('*.ts')),
             *sorted((ROOT/'scientific/rust-engineering/src').glob('*.rs'))]
    for source in sources:
        relative=source.relative_to(ROOT);dest=output/'source'/relative
        dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(source,dest);record['sourceSHA256'][str(relative)]=sha(source)
    def save():(output/'campaign.json').write_text(json.dumps(record,indent=2,allow_nan=False)+'\n')
    def peak_at(result,times):
        lookup={round(row['timeS'],10):row['maximumK'] for row in result['history']}
        return np.array([lookup[round(t,10)] for t in times])
    try:
        for backing in ['copper','stainless316']:
            original=foundation/(backing+'-delivered-delivery.json');base_case=foundation/(backing+'-delivered-case.json')
            frozen=output/(backing+'-input.json');shutil.copy2(original,frozen)
            record.setdefault('inputSHA256',{})[frozen.name]=sha(frozen)
            settings=json.loads(base_case.read_text());results={}
            variants=[('baseline',{}),('film-16',{'depthCells':16}),('film-32',{'depthCells':32}),
                      ('backing-16',{'backingCells':16}),('backing-64',{'backingCells':64}),
                      ('samples-80',{'samples':80}),('samples-320',{'samples':320}),
                      ('coolant-4',{'coolantCells':4}),('coolant-16',{'coolantCells':16})]
            for name,change in variants:
                case=copy.deepcopy(settings);resolution=dict(depthCells=8,backingCells=32,samples=160)
                for key,value in change.items():
                    if key=='coolantCells':case[key]=value
                    else:resolution[key]=value
                path=output/(backing+'-'+name);path.mkdir()
                case_path=path/'case.json';resolution_path=path/'resolution.json';source_path=path/'input.json'
                case_path.write_text(json.dumps(case,indent=2)+'\n');resolution_path.write_text(json.dumps(resolution,indent=2)+'\n')
                args=[str(ROOT/'node_modules/.bin/tsx'),str(ROOT/'scripts/export-engineering-run.ts'),str(frozen),str(source_path),str(case_path),str(resolution_path)]
                start=time.monotonic()
                with (path/'export.log').open('w') as log:
                    subprocess.run(args,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=1800)
                source=json.loads(source_path.read_text());assert source['caseSHA256']==sha(case_path)
                assert source['resolutionSHA256']==sha(resolution_path)
                result=solve(source,case)
                (path/'thermal.json').write_text(json.dumps(result,allow_nan=False)+'\n')
                audit_args=[sys.executable,str(ROOT/'scripts/audit-target-energy.py'),str(source_path),str(case_path),str(path/'thermal.json'),str(path/'energy-audit.json')]
                with (path/'audit.log').open('w') as log:subprocess.run(audit_args,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=1800)
                results[name]=dict(history=[dict(timeS=h['timeS'],maximumK=h['maximumK']) for h in result['history']])
                entry=dict(backing=backing,id=name,change=change,resolution=resolution,coolantCells=case['coolantCells'],
                           maximumK=max(h['maximumK'] for h in result['history']),elapsedS=time.monotonic()-start,
                           inputSHA256=sha(source_path),caseSHA256=sha(case_path),thermalSHA256=sha(path/'thermal.json'),energyAuditPassed=True)
                record['cases'].append(entry);save();print(backing,name,entry['maximumK'],flush=True)
            groups={'film':['baseline','film-16','film-32'],'backing':['backing-16','baseline','backing-64'],
                    'samples':['samples-80','baseline','samples-320'],'coolant':['coolant-4','baseline','coolant-16']}
            for dimension,names in groups.items():
                shared=sorted(set.intersection(*[{round(h['timeS'],10) for h in results[name]['history']} for name in names]))
                assert shared and shared[0]==0 and shared[-1]==15
                peaks=[peak_at(results[name],shared) for name in names]
                errors=[float(np.max(np.abs(a-b))) for a,b in zip(peaks,peaks[1:])]
                passed=errors[-1]<.05 and (errors[-1]<errors[0] or max(errors)<1e-7)
                record['comparisons'].append(dict(backing=backing,dimension=dimension,levels=names,commonTimesS=shared,errorsK=errors,criterionK=.05,passed=passed));save()
        record.update(status='complete',allResolutionChecksPassed=all(x['passed'] for x in record['comparisons']))
    except BaseException as error:record.update(status='failed',error=str(error));raise
    finally:save()
    return record


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('foundation');parser.add_argument('output')
    args=parser.parse_args();run(args.foundation,args.output)

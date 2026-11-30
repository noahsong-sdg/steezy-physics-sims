"""Check source tolerances and joint target refinement for both backings."""
import argparse
import copy
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import time
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scientific/reactor-engineering'))
from source_error import temperature_bound
from thermal import solve


def run(foundation,output):
    foundation=Path(foundation).resolve();output=Path(output).resolve()
    if output.exists():raise FileExistsError(output)
    output.mkdir(parents=True)
    sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
    record=dict(status='running',qualified=False,appIntegrationAllowed=False,sources=[],sourceComparisons=[],jointCases=[],jointComparisons=[],commands=[],
                gitCommit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
                environment=dict(python=sys.version,platform=platform.platform(),packages={p:importlib.metadata.version(p) for p in ['numpy','scipy']}))
    paths=[Path(__file__).resolve(),ROOT/'scripts/export-engineering-run.ts',ROOT/'scripts/audit-target-energy.py',
           ROOT/'docs/requirements/studies/S-02-TARGET.md',*sorted((ROOT/'scientific/reactor-engineering').glob('*.py')),
           *sorted((ROOT/'src').glob('*.ts')),*sorted((ROOT/'scientific/rust-engineering/src').glob('*.rs'))]
    record['sourceSHA256']={str(p.relative_to(ROOT)):sha(p) for p in paths}
    for p in paths:
        dest=output/'source'/p.relative_to(ROOT);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
    def save():(output/'campaign.json').write_text(json.dumps(record,indent=2,allow_nan=False)+'\n')
    def command(args,log):
        item=dict(argv=list(map(str,args)),cwd=str(ROOT),log=str(log.relative_to(output)),status='running')
        record['commands'].append(item);save();start=time.monotonic()
        with log.open('w') as stream:result=subprocess.run(args,cwd=ROOT,stdout=stream,stderr=subprocess.STDOUT,check=False,timeout=1800)
        item.update(status='complete' if result.returncode==0 else 'failed',exitCode=result.returncode,elapsedS=time.monotonic()-start);save()
        if result.returncode:raise RuntimeError('Campaign command failed: '+str(log))
    def export(backing,name,base,case,resolution,controls):
        path=output/(backing+'-'+name);path.mkdir()
        frozen=copy.deepcopy(base);frozen['target'].update(controls)
        files={'frozen.json':frozen,'case.json':case,'resolution.json':resolution}
        for filename,data in files.items():(path/filename).write_text(json.dumps(data,indent=2,allow_nan=False)+'\n')
        command([str(ROOT/'node_modules/.bin/tsx'),str(ROOT/'scripts/export-engineering-run.ts'),str(path/'frozen.json'),str(path/'input.json'),str(path/'case.json'),str(path/'resolution.json')],path/'export.log')
        source=json.loads((path/'input.json').read_text())
        if source['caseSHA256']!=sha(path/'case.json') or source['resolutionSHA256']!=sha(path/'resolution.json'):
            raise ValueError('Source identity differs from its case or resolution.')
        return path,source
    try:
        for backing in ['copper','stainless316']:
            frozen_path=foundation/(backing+'-delivered-delivery.json');case_path=foundation/(backing+'-delivered-case.json')
            base=json.loads(frozen_path.read_text());case=json.loads(case_path.read_text())
            record.setdefault('foundationSHA256',{})[str(frozen_path)]=sha(frozen_path);record['foundationSHA256'][str(case_path)]=sha(case_path)
            fine=dict(case,radialCells=256,coolantCells=64,maxStepS=.0001953125)
            resolution=dict(depthCells=32,backingCells=64,samples=320)
            variants=[('relative-4',1e-4,1e-8,.2),('relative-5',1e-5,1e-8,.2),('relative-6',1e-6,1e-8,.2),
                      ('absolute-9',1e-6,1e-9,.2),('absolute-10',1e-6,1e-10,.2),('step-1',1e-6,1e-10,.1),('step-05',1e-6,1e-10,.05)]
            sources={}
            for name,relative,absolute,step in variants:
                controls=dict(relativeTolerance=relative,absoluteTolerance=absolute,maxStepS=step)
                path,source=export(backing,name,base,fine,resolution,controls);sources[name]=source
                record['sources'].append(dict(backing=backing,id=name,controls=controls,inputSHA256=sha(path/'input.json')));save();print(backing,name,'exported',flush=True)
            for dimension,names in [('relative',['relative-4','relative-5','relative-6']),('absolute',['relative-6','absolute-9','absolute-10']),('step',['absolute-10','step-1','step-05'])]:
                bounds=[temperature_bound(sources[a],sources[b],fine) for a,b in zip(names,names[1:])]
                record['sourceComparisons'].append(dict(backing=backing,dimension=dimension,levels=names,bounds=bounds,criterionK=.005,
                    passed=all(b['maximumTemperatureDifferenceBoundK']<.005 for b in bounds)));save()
            del sources
            histories=[]
            for level,(nr,nf,nb,nc,step) in enumerate([(64,8,16,16,.00078125),(128,16,32,32,.000390625),(256,32,64,64,.0001953125)]):
                settings=dict(case,radialCells=nr,coolantCells=nc,maxStepS=step)
                controls=dict(relativeTolerance=1e-6,absoluteTolerance=1e-10,maxStepS=.05)
                path,source=export(backing,'joint-'+str(level),base,settings,dict(depthCells=nf,backingCells=nb,samples=320),controls)
                start=time.monotonic();result=solve(source,settings)
                (path/'thermal.json').write_text(json.dumps(result,allow_nan=False)+'\n')
                command([sys.executable,str(ROOT/'scripts/audit-target-energy.py'),str(path/'input.json'),str(path/'case.json'),str(path/'thermal.json'),str(path/'energy-audit.json')],path/'audit.log')
                histories.append({round(h['timeS'],10):h['maximumK'] for h in result['history']})
                record['jointCases'].append(dict(backing=backing,level=level,maximumK=max(histories[-1].values()),elapsedThermalAndAuditS=time.monotonic()-start,
                    inputSHA256=sha(path/'input.json'),caseSHA256=sha(path/'case.json'),thermalSHA256=sha(path/'thermal.json'),energyAuditPassed=True));save()
                del result,source
                print(backing,'joint',level,'complete',flush=True)
            times=sorted(set.intersection(*[set(h) for h in histories]))
            if len(times)!=len(histories[0]) or any(set(h)!=set(times) for h in histories):raise ValueError('Joint cases need identical retained times.')
            errors=[max(abs(a[t]-b[t]) for t in times) for a,b in zip(histories,histories[1:])]
            record['jointComparisons'].append(dict(backing=backing,commonTimesS=times,errorsK=errors,criterionK=.05,
                passed=errors[-1]<.05 and (errors[-1]<errors[0] or max(errors)<1e-7)));save()
        record.update(status='complete',allSourceChecksPassed=all(r['passed'] for r in record['sourceComparisons']),
                      allJointChecksPassed=all(r['passed'] for r in record['jointComparisons']))
    except BaseException as error:record.update(status='failed',error=str(error));raise
    finally:save()


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('foundation');parser.add_argument('output');args=parser.parse_args();run(args.foundation,args.output)

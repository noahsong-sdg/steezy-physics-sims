"""Extend the retained 8/16-cell coolant comparison with a fresh 32-cell case."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scientific/reactor-engineering'))
from thermal import solve


def run(previous,output):
    previous=Path(previous).resolve();output=Path(output).resolve()
    if output.exists():raise FileExistsError(output)
    old=json.loads((previous/'campaign.json').read_text())
    if old['status']!='complete':raise ValueError('Wait for the original campaign to complete.')
    sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    output.mkdir(parents=True)
    record=dict(status='running',qualified=False,appIntegrationAllowed=False,comparisons=[],previousCampaignSHA256=sha(previous/'campaign.json'))
    sources=[Path(__file__).resolve(),ROOT/'scripts/export-engineering-run.ts',
             *sorted((ROOT/'scientific/reactor-engineering').glob('*.py')),*sorted((ROOT/'src').glob('*.ts')),
             *sorted((ROOT/'scientific/rust-engineering/src').glob('*.rs'))]
    record['sourceSHA256']={str(p.relative_to(ROOT)):sha(p) for p in sources}
    for p in sources:
        dest=output/'source'/p.relative_to(ROOT);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
    def save():(output/'campaign.json').write_text(json.dumps(record,indent=2,allow_nan=False)+'\n')
    try:
        for backing in ['copper','stainless316']:
            histories=[];retained=[]
            for name in ['baseline','coolant-16']:
                row=next(r for r in old['cases'] if r['backing']==backing and r['id']==name)
                path=previous/(backing+'-'+name)/'thermal.json';assert sha(path)==row['thermalSHA256']
                histories.append([dict(timeS=h['timeS'],maximumK=h['maximumK']) for h in json.loads(path.read_text())['history']])
                retained.append(dict(path=str(path),sha256=sha(path)))
            path=output/backing;path.mkdir();case=json.loads((previous/(backing+'-coolant-16')/'case.json').read_text());case['coolantCells']=32
            case_path=path/'case.json';case_path.write_text(json.dumps(case,indent=2)+'\n')
            resolution=path/'resolution.json';resolution.write_text('{"depthCells":8,"backingCells":32,"samples":160}\n')
            source_path=path/'input.json';frozen=previous/(backing+'-input.json')
            command=[str(ROOT/'node_modules/.bin/tsx'),str(ROOT/'scripts/export-engineering-run.ts'),str(frozen),str(source_path),str(case_path),str(resolution)]
            with (path/'export.log').open('w') as log:subprocess.run(command,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=1800)
            source=json.loads(source_path.read_text());assert source['caseSHA256']==sha(case_path)
            result=solve(source,case);thermal_path=path/'thermal.json';thermal_path.write_text(json.dumps(result,allow_nan=False)+'\n')
            audit_command=[sys.executable,str(ROOT/'scripts/audit-target-energy.py'),str(source_path),str(case_path),str(thermal_path),str(path/'energy-audit.json')]
            with (path/'audit.log').open('w') as log:subprocess.run(audit_command,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=1800)
            histories.append(result['history']);maps=[{round(h['timeS'],10):h['maximumK'] for h in history} for history in histories]
            times=sorted(set.intersection(*[set(m) for m in maps]));assert times[0]==0 and times[-1]==15
            values=[np.array([m[t] for t in times]) for m in maps];errors=[float(np.max(np.abs(a-b))) for a,b in zip(values,values[1:])]
            record['comparisons'].append(dict(backing=backing,levels=[8,16,32],errorsK=errors,criterionK=.05,
                passed=errors[-1]<.05 and errors[-1]<errors[0],commonTimesS=times,retained=retained,
                commands=[command,audit_command],inputSHA256=sha(source_path),caseSHA256=sha(case_path),thermalSHA256=sha(thermal_path),
                maximumK=max(h['maximumK'] for h in result['history']),energyAuditPassed=True));save()
            print(backing,errors,flush=True)
        record.update(status='complete',allCoolantChecksPassed=all(r['passed'] for r in record['comparisons']))
    except BaseException as error:record.update(status='failed',error=str(error));raise
    finally:save()


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('previous');parser.add_argument('output');args=parser.parse_args();run(args.previous,args.output)

"""Run the declared fixed-history split-counter study with native resource records."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scientific/reactor-engineering'))
from published import EXE,XS
from steel_cadis_transport import prepare
from steel_precision import report


def run(output, particles=125):
    if isinstance(particles, bool) or not isinstance(particles, int) or particles < 1:
        raise ValueError('Supply a positive integer particle count per batch.')
    output=Path(output).resolve()
    if output.exists():raise FileExistsError(output)
    output.mkdir(parents=True)
    sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
    record=dict(status='running',qualified=False,appIntegrationAllowed=False,runs=[],comparisons=[],
                gitCommit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
                nativeBinarySHA256=sha(EXE),environment=dict(FI_PROVIDER='tcp',OPENMC_CROSS_SECTIONS=str(XS),OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1'))
    paths=[Path(__file__).resolve(),ROOT/'docs/requirements/studies/S-02-TARGET.md',*sorted((ROOT/'scientific/reactor-engineering').glob('*.py'))]
    record['sourceSHA256']={str(p.relative_to(ROOT)):sha(p) for p in paths}
    for p in paths:
        dest=output/'source'/p.relative_to(ROOT);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
    def save():(output/'campaign.json').write_text(json.dumps(record,indent=2,allow_nan=False)+'\n')
    source=ROOT/'output/physics-validation-followup/fng-str-onaxis-1001'
    importance=ROOT/'output/graduate-steel-domain-20261129-r3'
    archive=ROOT/'output/physics-validation-followup/official-fng-str/fng_str'
    domain=json.loads((importance/'domain-audit.json').read_text())
    if not domain['integrationScreenPassed'] or domain['nativeExitCode']!=0:raise ValueError('The importance pilot is not admitted.')
    record['importanceAuditSHA256']=sha(importance/'domain-audit.json')
    try:
        for limit in [12,24,36]:
            completed=[]
            for seed in [3001,3101]:
                path=output/('split-'+str(limit)+'-seed-'+str(seed))
                prepare(source,importance,path,particles=particles,seed=seed,max_history_splits=limit)
                args=['/usr/bin/time','-l',EXE,'-s','1']
                row=dict(splitCounterLimit=limit,seed=seed,histories=40*particles,directory=path.name,argv=args,status='running',timeoutS=120)
                record['runs'].append(row);save();start=time.monotonic()
                with (path/'run.log').open('w') as stream:
                    process=subprocess.Popen(args,cwd=path,env=dict(os.environ,**record['environment']),stdout=stream,stderr=subprocess.STDOUT,start_new_session=True)
                    try:
                        code=process.wait(timeout=120)
                        row.update(status='complete' if code==0 else 'failed',nativeExitCode=code)
                    except subprocess.TimeoutExpired:
                        os.killpg(process.pid,signal.SIGTERM)
                        try:process.wait(timeout=10)
                        except subprocess.TimeoutExpired:
                            os.killpg(process.pid,signal.SIGKILL);process.wait()
                        row.update(status='timeout',nativeExitCode=process.returncode)
                        (path/'termination.json').write_text(json.dumps(dict(reason='Declared 120 s native runtime limit',qualified=False))+'\n')
                row['wallTimeS']=time.monotonic()-start
                text=(path/'run.log').read_text();memory=re.search(r'(\d+)\s+maximum resident set size',text)
                row['maximumResidentSetBytes']=int(memory.group(1)) if memory else None
                row['logSHA256']=sha(path/'run.log');save()
                if row['status']=='complete':completed.append(path)
                print(limit,seed,row['status'],row['wallTimeS'],flush=True)
            if len(completed)==2:
                result=report(archive,completed,output/('precision-'+str(limit)+'.json'))
                record['comparisons'].append(dict(splitCounterLimit=limit,deepPrecisionScreenPassed=result['deepPrecisionScreenPassed'],
                    passedDetectorPairs=sum(r['passed'] for r in result['independentSeedChecks']),detectorPairs=len(result['independentSeedChecks']),
                    positiveDeepResponses=[sum(r['positiveScore'] for r in row['deep']) for row in result['records']],
                    precisionSummarySHA256=sha(output/('precision-'+str(limit)+'.json'))));save()
        record.update(status='complete' if all(r['status']=='complete' for r in record['runs']) else 'incomplete')
    except BaseException as error:record.update(status='failed',error=str(error));raise
    finally:save()


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('output');parser.add_argument('--particles',type=int,default=125)
    args=parser.parse_args();run(args.output,args.particles)

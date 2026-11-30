"""Compare fixed-grid deposition integration against the declared energy-coordinate reference."""
import argparse
import hashlib
import json
import platform
from pathlib import Path
import shutil
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scientific/reactor-engineering'))
from source_error import temperature_bound


def run(foundation,output):
    foundation=Path(foundation).resolve();output=Path(output).resolve()
    if output.exists():raise FileExistsError(output)
    campaign=json.loads((foundation/'campaign.json').read_text())
    if campaign['status']!='complete':raise ValueError('Wait for the complete joint campaign.')
    output.mkdir(parents=True)
    sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
    record=dict(status='running',qualified=False,appIntegrationAllowed=False,cases=[],comparisons=[],commands=[],
                gitCommit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
                environment=dict(python=sys.version,platform=platform.platform(),node=subprocess.check_output(['node','--version'],text=True).strip()),
                foundationCampaignSHA256=sha(foundation/'campaign.json'))
    paths=[Path(__file__).resolve(),ROOT/'package-lock.json',ROOT/'scripts/reference-target-deposition.ts',ROOT/'scripts/references/deposition.ts',
           ROOT/'docs/requirements/studies/S-02-TARGET.md',*sorted((ROOT/'scientific/reactor-engineering').glob('*.py')),
           *sorted((ROOT/'src').glob('*.ts'))]
    record['sourceSHA256']={str(p.relative_to(ROOT)):sha(p) for p in paths}
    for p in paths:
        dest=output/'source'/p.relative_to(ROOT);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
    def save():(output/'campaign.json').write_text(json.dumps(record,indent=2,allow_nan=False)+'\n')
    try:
        for backing in ['copper','stainless316']:
            source_path=foundation/(backing+'-joint-2')/'input.json';case_path=source_path.parent/'case.json'
            original=json.loads(source_path.read_text());case=json.loads(case_path.read_text())
            expected=next(r for r in campaign['jointCases'] if r['backing']==backing and r['level']==2)
            if sha(source_path)!=expected['inputSHA256'] or sha(case_path)!=expected['caseSHA256']:
                raise ValueError('The retained joint input or case hash differs.')
            shutil.copy2(source_path,output/(backing+'-production.json'));shutil.copy2(case_path,output/(backing+'-case.json'))
            levels=[]
            for intervals in [32,64,128]:
                path=output/(backing+'-'+str(intervals)+'.json');log=path.with_suffix('.log')
                args=[str(ROOT/'node_modules/.bin/tsx'),str(ROOT/'scripts/reference-target-deposition.ts'),str(source_path),str(path),str(intervals)]
                command=dict(argv=args,cwd=str(ROOT),log=log.name,status='running');record['commands'].append(command);save();start=time.monotonic()
                with log.open('w') as stream:result=subprocess.run(args,cwd=ROOT,stdout=stream,stderr=subprocess.STDOUT,timeout=1800,check=False)
                command.update(status='complete' if result.returncode==0 else 'failed',exitCode=result.returncode,elapsedS=time.monotonic()-start);save()
                if result.returncode:raise RuntimeError('Reference command failed: '+log.name)
                reference=json.loads(path.read_text())
                if reference['inputSHA256']!=sha(source_path):raise ValueError('The reference source hash differs.')
                levels.append(reference)
                record['cases'].append(dict(backing=backing,intervals=intervals,inputSHA256=sha(source_path),caseSHA256=sha(case_path),
                    referenceSHA256=sha(path),maximumBeamEnergyResidualKeV=reference['reference']['maxEnergyResidualKeV']));save()
                print(backing,intervals,'complete',flush=True)
            bounds=[temperature_bound(a,b,case) for a,b in zip(levels,levels[1:])]
            production=temperature_bound(original,levels[-1],case)
            record['comparisons'].append(dict(backing=backing,referenceBounds=bounds,referenceCriterionK=.0005,
                referencePassed=bounds[-1]['maximumTemperatureDifferenceBoundK']<.0005,
                productionBound=production,productionCriterionK=.005,productionPassed=production['maximumTemperatureDifferenceBoundK']<.005));save()
        record.update(status='complete',allReferenceChecksPassed=all(r['referencePassed'] for r in record['comparisons']),
                      allProductionChecksPassed=all(r['productionPassed'] for r in record['comparisons']))
    except BaseException as error:record.update(status='failed',error=str(error));raise
    finally:save()


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('foundation');parser.add_argument('output');args=parser.parse_args();run(args.foundation,args.output)

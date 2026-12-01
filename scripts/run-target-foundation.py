"""Reproduce both backing cases with imposed and beamline-derived sources."""
import argparse
from datetime import datetime, timezone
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

ROOT=Path(__file__).resolve().parents[1]


def run(output, sweeps=False, refine_delivered=False):
    output=Path(output).resolve()
    if output.exists():raise FileExistsError(output)
    if sweeps and refine_delivered:
        raise ValueError('Run coarse sensitivity screens separately; their automatic radial doubling exceeds the refined campaign mesh limit.')
    output.mkdir(parents=True)
    digest=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
    sources=[*sorted((ROOT/'scientific/reactor-engineering').glob('*.py')),
             *sorted((ROOT/'scientific/reactor-engineering').glob('*.json')),
             ROOT/'scripts/export-engineering-run.ts',Path(__file__).resolve(),ROOT/'scripts/audit-target-energy.py']
    sources += [ROOT/'src'/name for name in ['coupled-target.ts','target-conduction.ts','target-material.ts','target-isotopes.ts','target-radiation.ts','fusion-reactor.ts','deuteron-stopping.ts','physics.ts','producing-code.ts']]
    sources += [*sorted((ROOT/'scientific/rust-engineering/src').glob('*.rs')),
                *[ROOT/'scientific/rust-engineering'/name for name in ['Cargo.toml','Cargo.lock','rust-toolchain.toml']]]
    record=dict(schemaVersion=1,status='running',qualified=False,appIntegrationAllowed=False,
        createdUTC=datetime.now(timezone.utc).isoformat(),gitCommit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
        environment=dict(python=sys.version,executable=sys.executable,platform=platform.platform(),
            packages={name:importlib.metadata.version(name) for name in ['numpy','scipy']}),
        codeAndInputSHA256={str(p.relative_to(ROOT)):digest(p) for p in sources},commands=[],cases=[])
    for p in sources:
        dest=output/'source'/p.relative_to(ROOT);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
    def save(): (output/'campaign.json').write_text(json.dumps(record,indent=2,allow_nan=False)+'\n')
    def command(args,label):
        log=output/(label+'.log'); item=dict(argv=list(map(str,args)),cwd=str(ROOT),log=log.name,status='running')
        record['commands'].append(item);save();start=time.monotonic()
        with log.open('w') as stream:
            result=subprocess.run(args,cwd=ROOT,env=dict(os.environ,OMP_NUM_THREADS='1'),stdout=stream,stderr=subprocess.STDOUT,timeout=1800)
        item.update(status='complete' if result.returncode==0 else 'failed',exitCode=result.returncode,elapsedS=time.monotonic()-start);save()
        if result.returncode:raise RuntimeError('Campaign step failed: '+label)
    try:
        for backing in ['copper','stainless316']:
            baseline_case=ROOT/f'scientific/reactor-engineering/{backing}.json'
            frozen=ROOT/'scientific/reactor-engineering/default-source.json'
            for mode in ['imposed','delivered']:
                name=backing+'-'+mode; input_path=frozen;case=baseline_case
                if mode=='delivered':
                    input_path=output/(name+'-delivery.json')
                    command([sys.executable,ROOT/'scientific/reactor-engineering/beam_delivery.py',frozen,case,input_path],name+'-beam')
                    case=output/(name+'-case.json')
                    settings=json.loads(input_path.read_text())['engineeringCase']
                    if refine_delivered:
                        settings.update(radialCells=256,radialRefinement=[64,128,256],maxStepS=.000390625,
                                        timeRefinementS=[.0015625,.00078125,.000390625])
                    case.write_text(json.dumps(settings,indent=2)+'\n')
                source=output/(name+'-source.json');result_path=output/name
                command([ROOT/'node_modules/.bin/tsx',ROOT/'scripts/export-engineering-run.ts',input_path,source,case],name+'-source')
                command([sys.executable,ROOT/'scientific/reactor-engineering/run.py',source,case,result_path],name+'-thermal')
                command([sys.executable,ROOT/'scripts/audit-target-energy.py',source,case,result_path/'thermal.json',result_path/'independent-energy.json'],name+'-audit')
                summary=json.loads((result_path/'summary.json').read_text())
                record['cases'].append(dict(id=name,temperatureConverged=summary['temperatureConverged'],
                    maximumK=summary['maximumK'],maximumSampledElasticStressPa=summary['maximumVonMisesPa'],
                    coolantLimitExceeded=summary['singlePhaseLimitExceeded'],energyAuditPassed=True,
                    summarySHA256=digest(result_path/'summary.json')));save()
                if sweeps and mode=='delivered':
                    command([sys.executable,ROOT/'scientific/reactor-engineering/sensitivity.py',source,case,output/(name+'-sensitivity')],name+'-sensitivity')
        record.update(status='complete',numericalTemperatureChecksPassed=all(c['temperatureConverged'] for c in record['cases']),
            interpretation='Four conditional target scenarios. Beamline-derived charged footprint is recomputed upstream of target reactions and heat. Neutral delivery and experimental validation remain open. Stress is sampled, not a failure/lifetime result. Sweeps use assumed ranges, not confidence intervals.')
    except BaseException as error:
        record.update(status='failed',error=str(error));raise
    finally:save()
    return record


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('output');parser.add_argument('--sweeps',action='store_true')
    parser.add_argument('--refine-delivered',action='store_true')
    args=parser.parse_args();run(args.output,args.sweeps,args.refine_delivered)

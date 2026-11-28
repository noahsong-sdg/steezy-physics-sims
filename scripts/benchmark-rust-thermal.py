"""Compare complete thermal histories in fresh, serial processes."""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import resource
import statistics
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scientific/reactor-engineering'))
TEMPERATURE_KEYS=['temperatureK','coolantK','maximumK']
ENERGY_KEYS=['storedChangeJ','depositedJ','outletHeatJ','pumpElectricJ','energyResidualJ']


def worker(backend,inputs,output):
    import numpy as np
    from thermal import solve
    data=json.loads(Path(inputs).read_text());output=Path(output)
    start=time.perf_counter();result=solve(data['run'],data['case'],backend=backend);elapsed=time.perf_counter()-start
    rss=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*(1 if sys.platform=='darwin' else 1024)
    np.savez_compressed(output.with_suffix('.npz'),**{key:np.array([r[key] for r in result['history']]) for key in TEMPERATURE_KEYS+ENERGY_KEYS+['timeS']})
    record=dict(elapsedS=elapsed,maximumRSSBytes=rss,backend=result['numericalBackend'],
        interceptedFraction=result['interceptedFraction'],singlePhaseLimitExceeded=result['singlePhaseLimitExceeded'])
    output.write_text(json.dumps(record,indent=2)+'\n')


def synthetic(backing,nr,nz):
    k,cv=(400,3450000) if backing=='copper' else (15,4000000)
    target=dict(depthCells=nz//2,backingCells=nz-nz//2,filmThicknessM=.001,backingThicknessM=.001,
        filmConductivityWMK=5,backingConductivityWMK=k,filmHeatCapacityJm3K=2e6,backingHeatCapacityJm3K=cv,
        initialK=300,contactResistanceM2KPerW=1e-4)
    history=[dict(timeS=t,cellDepositedPowerW=[power/nz]*nz,assemblyHeatW=power) for t,power in [(0,100),(.125,200),(.3,0),(.5,0)]]
    case=dict(radialCells=nr,coolantCells=16,targetRadiusM=.02,maxStepS=.01,lossOfCoolingS=.253,
        beamProfile=dict(kind='gaussian',sigmaM=.008),coolant=dict(densityKgM3=997,heatCapacityJKgK=4180,
        viscosityPaS=.00089,conductivityWMK=.6,diameterM=.01,lengthM=2,inletK=293.15,maximumK=350,pumpEfficiency=.6,massFlowKgS=.1))
    return dict(run=dict(config=target,history=history,source={}),case=case)


def benchmark(output,recorded):
    import numpy as np
    output=Path(output).resolve();output.mkdir(parents=True,exist_ok=False)
    paths=[Path(__file__),*sorted((ROOT/'scientific/rust-engineering/src').glob('*.rs')),
        *[ROOT/'scientific/rust-engineering'/name for name in ['Cargo.toml','Cargo.lock','rust-toolchain.toml']],
        *[ROOT/'scientific/reactor-engineering'/name for name in ['thermal.py','coolant.py','rust_thermal.py','rust_assembly.py']]]
    result=dict(status='running',qualified=False,platform=platform.platform(),python=sys.version,
        packages={name:importlib.metadata.version(name) for name in ['numpy','scipy']},
        tolerances=dict(temperatureRtol=1e-11,temperatureAtolK=1e-8,energyRtol=1e-10,energyAtolJ=1e-7),
        sourceSHA256={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},cases=[])
    def save():(output/'benchmark.json').write_text(json.dumps(result,indent=2)+'\n')
    save()
    try:
        for p in paths:
            target=output/'source'/p.relative_to(ROOT);target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(p.read_bytes())
        cases=[(f'{b}-{nr}-{nz}',synthetic(b,nr,nz)) for b in ['copper','stainless316'] for nr,nz in [(8,8),(64,48),(128,96)]]
        if recorded:
            for backing in ['copper','stainless316']:
                for mode in ['imposed','delivered']:
                    source=Path(recorded)/(backing+'-'+mode+'-source.json')
                    settings=Path(recorded)/(backing+'-delivered-case.json') if mode=='delivered' else ROOT/f'scientific/reactor-engineering/{backing}.json'
                    source_data=json.loads(source.read_text())
                    if source_data.get('caseSHA256') and hashlib.sha256(settings.read_bytes()).hexdigest()!=source_data['caseSHA256']:
                        raise ValueError('Recorded source and case hashes differ.')
                    cases.append((backing+'-'+mode+'-recorded',dict(run=source_data,case=json.loads(settings.read_text()))))
        for name,inputs in cases:
            path=output/(name+'-input.json');path.write_text(json.dumps(inputs)+'\n')
            samples={b:[] for b in ['python-reference','rust']}
            for trial in range(3):
                states={}
                for backend in samples:
                    record=output/f'{name}-{trial}-{backend}.json'
                    with record.with_suffix('.log').open('w') as log:
                        subprocess.run([sys.executable,str(Path(__file__).resolve()),'--worker',backend,str(path),str(record)],cwd=ROOT,
                            env=dict(os.environ,OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1'),stdout=log,stderr=subprocess.STDOUT,check=True,timeout=300)
                    samples[backend].append(json.loads(record.read_text()))
                    with np.load(record.with_suffix('.npz')) as data:states[backend]={k:data[k].copy() for k in data.files}
                for key in TEMPERATURE_KEYS+ENERGY_KEYS:
                    rtol,atol=(1e-11,1e-8) if key in TEMPERATURE_KEYS else (1e-10,1e-7)
                    np.testing.assert_allclose(states['rust'][key],states['python-reference'][key],rtol=rtol,atol=atol,err_msg=name+': '+key)
                np.testing.assert_array_equal(states['rust']['timeS'],states['python-reference']['timeS'])
                for key in ['interceptedFraction','singlePhaseLimitExceeded']:
                    assert samples['rust'][-1][key]==samples['python-reference'][-1][key],name+': '+key
            medians={b:{k:statistics.median(s[k] for s in values) for k in ['elapsedS','maximumRSSBytes']} for b,values in samples.items()}
            result['cases'].append(dict(id=name,trials=3,allRetainedStatesMatch=True,medians=medians,
                speedup=medians['python-reference']['elapsedS']/medians['rust']['elapsedS'],inputSHA256=hashlib.sha256(path.read_bytes()).hexdigest()));save()
        result.update(status='complete',scope='Same sparse solver and time-step schedule. Timings exclude imports and output compression. RSS includes the interpreter. No device validation claim.')
    except BaseException as error:
        result.update(status='failed',error=repr(error));raise
    finally:save()
    print(json.dumps(result['cases'],indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('output',nargs='?');parser.add_argument('--worker',nargs=3);parser.add_argument('--recorded')
    args=parser.parse_args()
    if args.worker:worker(*args.worker)
    elif args.output:benchmark(args.output,args.recorded)
    else:parser.error('Supply a fresh output directory.')

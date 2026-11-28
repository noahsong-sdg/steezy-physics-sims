"""Compare native assembly with the retained Python reference in fresh processes."""
import argparse
import hashlib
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


def worker(backend,nr,nz,output):
    import numpy as np
    from plastic_structure import PlasticStructure
    material=dict(youngPa=200e9,poisson=.3,expansionPerK=1e-5,hardeningPa=1e9,yieldTableKPa=[[200,10e6],[600,10e6]])
    start=time.perf_counter()
    model=PlasticStructure(np.linspace(0,.02,nr+1),np.linspace(0,.002,nz+1),nz//2,
        dict(film=material,backing=material),'back-clamped',300,backend=backend)
    initialized=time.perf_counter()
    loaded=model.solve(np.full((nr,nz),350),force_tolerance=1e-11);unloaded=model.solve(np.full((nr,nz),300),force_tolerance=1e-11)
    finished=time.perf_counter()
    np.savez(output.with_suffix('.npz'),displacement=model.displacement,stress=model.stress,plastic=model.plastic)
    rss=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*(1 if sys.platform=='darwin' else 1024)
    result=dict(backend=backend,radialCells=nr,depthCells=nz,initializationS=initialized-start,
        solveS=finished-initialized,totalS=finished-start,maximumRSSBytes=rss,loaded=loaded,unloaded=unloaded)
    output.write_text(json.dumps(result,indent=2)+'\n')


def benchmark(output):
    import numpy as np
    output=Path(output).resolve();output.mkdir(parents=True,exist_ok=False)
    native=ROOT/'scientific/rust-engineering';paths=[Path(__file__),*native.glob('src/*.rs'),native/'Cargo.toml',native/'Cargo.lock',native/'rust-toolchain.toml']
    paths += [ROOT/'scientific/reactor-engineering'/name for name in ['plasticity.py','plastic_structure.py','stress.py','rust_assembly.py']]
    result=dict(schemaVersion=1,status='running',qualified=False,python=sys.version,platform=platform.platform(),
        tolerances=dict(forceResidual=1e-11,displacementRtol=1e-8,displacementAtolM=1e-13,stressRtol=1e-7,stressAtolPa=.05,plasticRtol=1e-8,plasticAtol=1e-12),
        sourceSHA256={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},cases=[])
    for path in paths:
        target=output/'source'/path.relative_to(ROOT);target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(path.read_bytes())
    for nr,nz in [(12,8),(32,24),(64,48)]:
        samples={b:[] for b in ['python-reference','rust']}
        for trial in range(3):
            states={}
            for backend in samples:
                name=f'{nr}-{nz}-{trial}-{backend}';record=output/(name+'.json')
                command=[sys.executable,str(Path(__file__).resolve()),'--worker',backend,str(nr),str(nz),str(record)]
                with (output/(name+'.log')).open('w') as log:
                    subprocess.run(command,cwd=ROOT,env=dict(os.environ,OMP_NUM_THREADS='1'),stdout=log,stderr=subprocess.STDOUT,check=True,timeout=300)
                samples[backend].append(json.loads(record.read_text()))
                with np.load(record.with_suffix('.npz')) as data:states[backend]={k:data[k].copy() for k in data.files}
            for key,rtol,atol in [('displacement',1e-8,1e-13),('stress',1e-7,.05),('plastic',1e-8,1e-12)]:
                np.testing.assert_allclose(states['rust'][key],states['python-reference'][key],rtol=rtol,atol=atol)
        medians={b:{key:statistics.median(s[key] for s in values) for key in ['totalS','solveS','initializationS','maximumRSSBytes']} for b,values in samples.items()}
        result['cases'].append(dict(radialCells=nr,depthCells=nz,trials=3,fullUnloadedStateParity=True,medians=medians,
            totalSpeedup=medians['python-reference']['totalS']/medians['rust']['totalS'],solveSpeedup=medians['python-reference']['solveS']/medians['rust']['solveS']))
        (output/'benchmark.json').write_text(json.dumps(result,indent=2)+'\n')
    result.update(status='complete',scope='Synthetic load/unload. Total timing includes mesh construction and two solves after imports. RSS includes the interpreter and numerical libraries. No device validation or physical convergence claim.')
    (output/'benchmark.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result['cases'],indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('output',nargs='?');parser.add_argument('--worker',nargs=4)
    args=parser.parse_args()
    if args.worker:worker(args.worker[0],int(args.worker[1]),int(args.worker[2]),Path(args.worker[3]))
    elif args.output:
        target=Path(args.output)
        if target.exists():parser.error('Supply a fresh benchmark directory.')
        try:benchmark(target)
        except Exception as error:
            if target.is_dir():(target/'failure.json').write_text(json.dumps(dict(status='failed',error=repr(error)),indent=2)+'\n')
            raise
    else:parser.error('Supply a fresh benchmark directory.')

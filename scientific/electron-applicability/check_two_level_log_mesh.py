"""Compare logarithmic slab meshes against independent population roots."""
import csv
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
from scipy.optimize import root
from check_two_level_transfer import independent_operator
from check_two_level_mesh import native


def independent(tau,theta,epsilon):
    # Construct all boundaries before differences, independently of native widths.
    u=np.linspace(0,1,9)
    distance=np.minimum(u,1-u)*2
    left=np.expm1(distance*np.log1p(tau/2))/tau
    edges=np.where(u<=.5,left,1-left)
    widths=np.diff(edges)
    b=1/np.expm1(theta)
    def equation(log_source):
        source=np.exp(log_source)
        j=independent_operator(tau*widths/(1+4*source))@source
        return (source-(1-epsilon)*j-epsilon*b)/b
    result=root(equation,np.full(8,np.log(b)),tol=1e-10)
    residual=float(max(abs(equation(result.x))))
    if not result.success or residual>1e-9:
        raise ValueError(f'Independent logarithmic solve failed: {result.message}; {residual}')
    source=np.exp(result.x)
    return 3*source/(1+4*source),residual


if __name__=='__main__':
    executable,output,raw=map(Path,sys.argv[1:])
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh raw directory')
    rows=[]
    for theta in (1.,5.):
        for epsilon in (.001,.1):
            for tau in (.01,1.,1e3,1e5):
                coarse,population=native(executable.resolve(),raw,tau,theta,epsilon,8,32,128,'surface-log')
                expected,residual=independent(tau,theta,epsilon)
                (raw/f'reference-{tau}-{theta}-{epsilon}.json').write_text(json.dumps(dict(upper=expected.tolist(),residual=residual),indent=2)+'\n')
                settings=[(n,32,128) for n in (128,256,512)]+[(512,16,128),(512,32,64)]
                results={s:native(executable.resolve(),raw,tau,theta,epsilon,*s,mesh='surface-log')[0] for s in settings}
                final=results[512,32,128]
                row=dict(theta=theta,epsilon=epsilon,tau=tau,populationError=float(max(abs(population[:,3]-expected))),referenceResidual=residual,
                         nonlinearResidual=max(d['residual'] for d in [coarse,*results.values()]),energyError=max(d['energy_error'] for d in [coarse,*results.values()]),meanUpper=final['mean_upper'],flux=final['flux'])
                for label,setting in [('spatial',(256,32,128)),('angular',(512,16,128)),('frequency',(512,32,64))]:
                    comparison=results[setting]
                    row[label+'PopulationChange']=abs(final['mean_upper']-comparison['mean_upper'])
                    row[label+'FluxChange']=abs(final['flux']/comparison['flux']-1)
                row['cells128Flux']=results[128,32,128]['flux']
                row['numericalPassed']=row['populationError']<=1e-6 and row['nonlinearResidual']<=1e-9 and row['energyError']<=1e-7
                row['resolutionPassed']=all(row[n+'PopulationChange']<=1e-4 and row[n+'FluxChange']<=1e-3 for n in ('spatial','angular','frequency'))
                rows.append(row)
                with output.with_suffix('.csv').open('w',newline='') as stream:
                    writer=csv.DictWriter(stream,fieldnames=list(row),lineterminator='\n')
                    writer.writeheader()
                    writer.writerows(rows)
                print(json.dumps(row),flush=True)
    manifest={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(raw.iterdir())}
    manifest_path=raw/'manifest.json'
    manifest_path.write_text(json.dumps(manifest,indent=2)+'\n')
    summary=dict(caseCount=len(rows),numericalPassingCases=sum(r['numericalPassed'] for r in rows),resolutionPassingCases=sum(r['resolutionPassed'] for r in rows),rawManifestSHA256=hashlib.sha256(manifest_path.read_bytes()).hexdigest(),scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),sourceSHA256=hashlib.sha256(Path(__file__).with_name('two_level_transfer.rs').read_bytes()).hexdigest(),meshSourceSHA256=hashlib.sha256(Path(__file__).with_name('slab_mesh.rs').read_bytes()).hexdigest(),executableSHA256=hashlib.sha256(executable.read_bytes()).hexdigest(),physicalDeviceValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary),flush=True)
    sys.exit(0 if all(r['numericalPassed'] and r['resolutionPassed'] for r in rows) else 1)

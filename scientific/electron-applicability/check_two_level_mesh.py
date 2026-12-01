"""Run the prospectively declared surface-mesh convergence study."""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.optimize import root
from check_two_level_transfer import independent_operator


def native(executable, raw, tau, theta, epsilon, cells, angles=32, frequencies=128, mesh='surface4'):
    payload=f'{tau} {theta} {epsilon} {cells} {angles} {frequencies} {mesh}\n'
    output=subprocess.run([str(executable)],input=payload,text=True,capture_output=True,check=True).stdout
    (raw/f'{mesh}-{tau}-{theta}-{epsilon}-{cells}-{angles}-{frequencies}.csv').write_text(output)
    lines=output.splitlines()
    diagnostics=dict(zip(lines[0].split(','),map(float,lines[1].split(','))))
    population=np.array([list(map(float,line.split(','))) for line in lines[3:]])
    if not np.isfinite(population).all() or not np.isfinite(list(diagnostics.values())).all():
        raise ValueError('Nonfinite native result')
    return diagnostics,population


def independent(tau,theta,epsilon):
    x=np.linspace(0,1,9)
    edges=np.where(x<=.5,.5*(2*x)**4,1-.5*(2*(1-x))**4)
    fractions=np.diff(edges)
    b=1/np.expm1(theta)
    def equation(log_source):
        source=np.exp(log_source)
        matrix=independent_operator(tau*fractions/(1+4*source))
        return (source-(1-epsilon)*(matrix@source)-epsilon*b)/b
    solution=root(equation,np.full(8,np.log(b)),tol=1e-10)
    residual=float(max(abs(equation(solution.x))))
    if not solution.success or residual>1e-9:
        raise ValueError(f'Independent solve failed: {solution.message}; {residual}')
    source=np.exp(solution.x)
    return 3*source/(1+4*source),residual


def campaign(executable, raw):
    raw.mkdir(parents=True,exist_ok=True)
    rows=[]
    for theta in (1.,5.):
        for epsilon in (.001,.1):
            for tau in (.01,1.,1e3,1e5):
                coarse,population=native(executable,raw,tau,theta,epsilon,8)
                expected,residual=independent(tau,theta,epsilon)
                (raw/f'reference-{tau}-{theta}-{epsilon}.json').write_text(json.dumps(dict(upper=expected.tolist(),residual=residual),indent=2)+'\n')
                settings=[(n,32,128) for n in (32,64,128,256)]+[(256,16,128),(256,32,32),(256,32,64)]
                results={s:native(executable,raw,tau,theta,epsilon,*s)[0] for s in settings}
                final=results[256,32,128]
                row=dict(theta=theta,epsilon=epsilon,tau=tau,populationError=float(max(abs(population[:,3]-expected))),referenceResidual=residual,
                         nonlinearResidual=max(d['residual'] for d in [coarse,*results.values()]),energyError=max(d['energy_error'] for d in [coarse,*results.values()]),meanUpper=final['mean_upper'],flux=final['flux'])
                for name,setting in [('spatial',(128,32,128)),('angular',(256,16,128)),('frequency',(256,32,64))]:
                    comparison=results[setting]
                    row[name+'PopulationChange']=abs(final['mean_upper']-comparison['mean_upper'])
                    row[name+'FluxChange']=abs(final['flux']/comparison['flux']-1)
                for n in (32,64,128,256):
                    row[f'cells{n}Flux']=results[n,32,128]['flux']
                if tau>=1000:
                    uniform=[native(executable,raw,tau,theta,epsilon,n,32,64,'uniform')[0] for n in (64,128)]
                    row['uniformPopulationChange']=abs(uniform[1]['mean_upper']-uniform[0]['mean_upper'])
                    row['uniformFluxChange']=abs(uniform[1]['flux']/uniform[0]['flux']-1)
                else:
                    row['uniformPopulationChange']=row['uniformFluxChange']=''
                row['numericalPassed']=row['populationError']<=1e-6 and row['nonlinearResidual']<=1e-9 and row['energyError']<=1e-7
                row['resolutionPassed']=all(row[n+'PopulationChange']<=1e-4 and row[n+'FluxChange']<=1e-3 for n in ('spatial','angular','frequency'))
                rows.append(row)
                print(json.dumps(row),flush=True)
    return rows


if __name__=='__main__':
    executable,output,raw=map(Path,sys.argv[1:])
    rows=campaign(executable.resolve(),raw)
    with output.with_suffix('.csv').open('w',newline='') as stream:
        writer=csv.DictWriter(stream,fieldnames=list(rows[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    manifest={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(raw.iterdir()) if p.name!='manifest.json'}
    manifest_path=raw/'manifest.json'
    manifest_path.write_text(json.dumps(manifest,indent=2)+'\n')
    summary=dict(caseCount=len(rows),numericalPassingCases=sum(r['numericalPassed'] for r in rows),resolutionPassingCases=sum(r['resolutionPassed'] for r in rows),rawFileCount=len(manifest),rawManifestSHA256=hashlib.sha256(manifest_path.read_bytes()).hexdigest(),scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),executableSHA256=hashlib.sha256(executable.read_bytes()).hexdigest(),physicalDeviceValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary),flush=True)
    sys.exit(0 if all(r['numericalPassed'] and r['resolutionPassed'] for r in rows) else 1)

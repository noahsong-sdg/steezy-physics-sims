"""Compare coupled native sources with an independent cell-integral operator."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from numpy.polynomial.legendre import leggauss
from scipy.optimize import root
from scipy.special import expn


def native(executable,tau,theta,epsilon,cells,angles=32,frequencies=64,raw_directory=None):
    result=subprocess.run([str(executable)],input=f'{tau} {theta} {epsilon} {cells} {angles} {frequencies}\n',text=True,capture_output=True,check=True)
    if raw_directory is not None:
        (raw_directory/f'native-{tau}-{theta}-{epsilon}-{cells}-{angles}-{frequencies}.csv').write_text(result.stdout)
    lines=result.stdout.splitlines()
    diagnostics=dict(zip(lines[0].split(','),map(float,lines[1].split(','))))
    populations=np.array([list(map(float,line.split(','))) for line in lines[3:]])
    if not np.all(np.isfinite(populations)) or np.any(populations[:,3]<0) or np.any(populations[:,3]>1) or np.any(populations[:,4]<=0):
        raise ValueError('Native populations left the physical interval.')
    return diagnostics,populations


def independent_operator(depths):
    n=len(depths)
    edges=np.r_[0,np.cumsum(depths)]
    gap=np.maximum(edges[:-1,None],edges[None,:-1])-np.minimum(edges[1:,None],edges[None,1:])
    gap=np.maximum(gap,0)
    x,w=leggauss(128)
    x=(x+1)*4
    w=w*4
    matrix=np.zeros((n,n))
    for offset,weight in zip(x,w):
        profile=np.exp(-offset*offset)
        a=profile*gap
        di=profile*depths[:,None]
        dj=profile*depths[None,:]
        difference=expn(3,a)-expn(3,a+di)-expn(3,a+dj)+expn(3,a+di+dj)
        kernel=difference/(2*di)
        t=profile*depths
        # The E2 recurrence avoids subtracting E3 from one half on the diagonal.
        grey=.5*(-np.expm1(-t)/t+expn(2,t))
        np.fill_diagonal(kernel,1-grey)
        matrix+=2*weight*profile/np.sqrt(np.pi)*kernel
    return matrix


def independent(tau,theta,epsilon,cells=8):
    b=1/np.expm1(theta)
    def equation(log_source):
        source=np.exp(log_source)
        depths=tau/cells/(1+4*source)
        j=independent_operator(depths)@source
        return (source-(1-epsilon)*j-epsilon*b)/b
    solution=root(equation,np.full(cells,np.log(b)),tol=1e-10)
    residual=max(abs(equation(solution.x)))
    if not solution.success or residual>1e-9:
        raise ValueError(f'Independent source solve failed: {solution.message}; residual={residual}')
    source=np.exp(solution.x)
    return 3*source/(1+4*source),residual


def campaign(executable,raw_directory):
    raw_directory.mkdir(parents=True,exist_ok=True)
    rows=[]
    for theta in (1.,5.):
        for epsilon in (.001,.1):
            for tau in (.01,1.,1e3,1e5):
                coarse,population=native(executable,tau,theta,epsilon,8,raw_directory=raw_directory)
                expected,reference_residual=independent(tau,theta,epsilon)
                (raw_directory/f'reference-{tau}-{theta}-{epsilon}-8.json').write_text(json.dumps(dict(upper=expected.tolist(),residual=float(reference_residual)),indent=2)+'\n')
                settings=[(16,32,64),(32,32,64),(64,32,64),(64,16,64),(64,32,32)]
                results={setting:native(executable,tau,theta,epsilon,*setting,raw_directory=raw_directory)[0] for setting in settings}
                final=results[64,32,64]
                row=dict(theta=theta,epsilon=epsilon,tau=tau,populationError=float(max(abs(population[:,3]-expected))),
                         referenceResidual=float(reference_residual),nonlinearResidual=max(r['residual'] for r in [coarse,*results.values()]),
                         energyError=max(r['energy_error'] for r in [coarse,*results.values()]),meanUpper=final['mean_upper'],flux=final['flux'])
                for name,setting in [('spatial',(32,32,64)),('angular',(64,16,64)),('frequency',(64,32,32))]:
                    comparison=results[setting]
                    row[name+'PopulationChange']=abs(final['mean_upper']-comparison['mean_upper'])
                    row[name+'FluxChange']=abs(final['flux']/comparison['flux']-1)
                row['spatial16MeanUpper']=results[16,32,64]['mean_upper']
                row['spatial32MeanUpper']=results[32,32,64]['mean_upper']
                row['numericalPassed']=bool(row['populationError']<=1e-6 and row['nonlinearResidual']<=1e-9 and row['energyError']<=1e-7)
                row['resolutionPassed']=all(row[name+'PopulationChange']<=1e-4 and row[name+'FluxChange']<=1e-3 for name in ['spatial','angular','frequency'])
                rows.append(row)
                print(json.dumps(dict(theta=theta,epsilon=epsilon,tau=tau,numericalPassed=row['numericalPassed'],resolutionPassed=row['resolutionPassed'])),flush=True)
    return rows


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('raw_directory',type=Path)
    args=parser.parse_args()
    executable=args.executable.resolve()
    rows=campaign(executable,args.raw_directory)
    csv_path=args.output.with_suffix('.csv')
    with csv_path.open('w',newline='') as stream:
        writer=csv.DictWriter(stream,fieldnames=list(rows[0]),lineterminator='\n')
        writer.writeheader();writer.writerows(rows)
    files=sorted([*args.raw_directory.glob('native-*.csv'),*args.raw_directory.glob('reference-*.json')])
    manifest={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    manifest_path=args.raw_directory/'manifest.json'
    manifest_path.write_text(json.dumps(manifest,indent=2)+'\n')
    summary=dict(rawFileCount=len(files),rawManifestSHA256=hashlib.sha256(manifest_path.read_bytes()).hexdigest(),numericalPassed=all(r['numericalPassed'] for r in rows),resolutionPassed=all(r['resolutionPassed'] for r in rows),caseCount=len(rows),
                 numericalPassingCases=sum(r['numericalPassed'] for r in rows),resolutionPassingCases=sum(r['resolutionPassed'] for r in rows),
                 casesSHA256=hashlib.sha256(csv_path.read_bytes()).hexdigest(),scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                 executableSHA256=hashlib.sha256(executable.read_bytes()).hexdigest(),physicalDeviceValidation=False,appIntegrationAllowed=False)
    args.output.write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary,indent=2))
    raise SystemExit(0 if summary['numericalPassed'] and summary['resolutionPassed'] else 1)

"""Public synthetic controls for prescribed multilevel radiation occupation."""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.constants import Boltzmann, h, c
from scipy.linalg import solve


def evaluate(executable,raw,name,levels,t,density,strengths,radiation,occupation):
    records=[f'T {t:.17e}',f'N {density:.17e}']
    records += [f'L {i} {g:.17e} {e:.17e}' for i,(g,e) in enumerate(levels)]
    records += [f'C {u} {l} {s:.17e}' for (u,l),s in strengths.items()]
    records += [f'A {u} {l} {a:.17e}' for (u,l),a in radiation.items()]
    records += [f'J {u} {l} {j:.17e}' for (u,l),j in occupation.items()]
    payload='\n'.join(records)+'\n'
    result=subprocess.run([str(executable)],input=payload,text=True,capture_output=True,check=True)
    (raw/f'{name}.input').write_text(payload)
    (raw/f'{name}.csv').write_text(result.stdout)
    lines=result.stdout.splitlines()
    assert lines[0]=='scale_s_minus1,column_sum_residual,stationary_residual'
    diagnostics=list(map(float,lines[1].split(',')))
    p=np.array([float(line.split(',')[1]) for line in lines[3:]])
    edges=np.zeros((len(levels),len(levels)))
    energy_terms=[]
    for (u,l),s in strengths.items():
        gap=(levels[u,1]-levels[l,1])*h*c*100
        down=density*8.629e-12*s/(levels[u,0]*np.sqrt(t))
        up=down*levels[u,0]/levels[l,0]*np.exp(-gap/(Boltzmann*t))
        edges[u,l]+=down
        edges[l,u]+=up
        energy_terms += [gap*up*p[l],-gap*down*p[u]]
    for (u,l),a in radiation.items():
        gap=(levels[u,1]-levels[l,1])*h*c*100
        j=occupation.get((u,l),0)
        down=a*(1+j)
        up=a*levels[u,0]/levels[l,0]*j
        edges[u,l]+=down
        edges[l,u]+=up
        energy_terms += [gap*up*p[l],-gap*down*p[u]]
    generator=edges.T-np.diag(edges.sum(axis=1))
    scale=max(-np.diag(generator))
    matrix=generator/scale
    matrix[-1]=1
    rhs=np.zeros(len(levels));rhs[-1]=1
    expected=solve(matrix,rhs)
    return p,dict(populationError=float(max(abs(p-expected))),normalizationError=float(abs(sum(p)-1)),minimumPopulation=float(min(p)),
                  energyError=float(abs(sum(energy_terms))/sum(abs(e) for e in energy_terms)),columnResidual=diagnostics[1],stationaryResidual=diagnostics[2],scaleError=float(abs(diagnostics[0]/scale-1)))


if __name__=='__main__':
    executable,output,raw=map(Path,sys.argv[1:])
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh raw directory')
    rows=[]
    levels=np.array([[2.,0.],[6.,10000.]])
    t,a=10000.,1e8
    for density in (1e14,1e18,1e22):
        for j in (0.,.01,1.,100.):
            p,row=evaluate(executable.resolve(),raw,f'two-{density}-{j}',levels,t,density,{(1,0):1.},{(1,0):a},{(1,0):j})
            down=density*8.629e-12/(6*np.sqrt(t))
            up=3*down*np.exp(-h*c*1e6/(Boltzmann*t))
            expected=(up+3*a*j)/(up+down+a*(1+4*j))
            row.update(kind='two',temperature=t,density=density,radiationControl=j,analyticError=float(abs(p[1]-expected)),boltzmannError=0.)
            rows.append(row)
    levels=np.array([[2.,0.],[6.,10000.],[10.,30000.]])
    strengths={(1,0):1.,(2,0):2.,(2,1):.5}
    radiation={(1,0):1e7,(2,0):2e6,(2,1):8e6}
    for t in (3000.,10000.,30000.):
        for density in (1e14,1e18,1e22):
            for factor in (.5,1.,2.):
                occupation={(u,l):1/np.expm1((levels[u,1]-levels[l,1])*h*c*100/(Boltzmann*t*factor)) for u,l in radiation}
                p,row=evaluate(executable.resolve(),raw,f'three-{t}-{density}-{factor}',levels,t,density,strengths,radiation,occupation)
                boltzmann=levels[:,0]*np.exp(-levels[:,1]*h*c*100/(Boltzmann*t));boltzmann/=sum(boltzmann)
                row.update(kind='three',temperature=t,density=density,radiationControl=factor,analyticError=0.,boltzmannError=float(max(abs(p-boltzmann))) if factor==1 else 0.)
                rows.append(row)
    for row in rows:
        row['passed']=bool(row['populationError']<=1e-10 and row['analyticError']<=1e-10 and row['boltzmannError']<=1e-10 and row['normalizationError']<=1e-12 and row['minimumPopulation']>=-1e-12 and row['energyError']<=1e-10 and row['columnResidual']<=1e-12 and row['stationaryResidual']<=1e-12 and row['scaleError']<=1e-12)
    with output.with_suffix('.csv').open('w',newline='') as stream:
        writer=csv.DictWriter(stream,fieldnames=list(rows[0]),lineterminator='\n');writer.writeheader();writer.writerows(rows)
    manifest={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(raw.iterdir())}
    manifest_path=raw/'manifest.json';manifest_path.write_text(json.dumps(manifest,indent=2)+'\n')
    summary=dict(caseCount=len(rows),passingCases=sum(r['passed'] for r in rows),rawFileCount=len(manifest),rawManifestSHA256=hashlib.sha256(manifest_path.read_bytes()).hexdigest(),sourceSHA256=hashlib.sha256(Path(__file__).with_name('lithium_populations.rs').read_bytes()).hexdigest(),scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),executableSHA256=hashlib.sha256(executable.read_bytes()).hexdigest(),selfConsistentRadiation=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n');print(json.dumps(summary,indent=2))
    sys.exit(0 if all(r['passed'] for r in rows) else 1)

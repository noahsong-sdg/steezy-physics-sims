"""Independent steady continuum flux and density comparison."""
import csv
import hashlib
import itertools
import json
from pathlib import Path
import tempfile
import numpy as np
from scipy.integrate import solve_bvp, quad

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-extraction-continuum-20261130'
HEADER=['tau_s','cells','purity','recovery','product_rate','balance']
CASES=set(itertools.product((.05,.5,5.),(32,64,128,256)))

def load(path):
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER: raise ValueError('Stale steady extraction schema.')
        for row in reader:
            values=np.array([float(row[key]) for key in HEADER])
            key=tuple(values[:2])
            if not np.isfinite(values).all() or key not in CASES or key in rows:
                raise ValueError('Invalid or duplicate steady extraction case.')
            if not 0<=values[2]<=1 or not 0<=values[3]<=1 or values[4]<=0 or values[5]<0:
                raise ValueError('Steady extraction result outside its physical domain.')
            rows[key]=values[2:]
    if set(rows)!=CASES: raise ValueError('Incomplete steady extraction campaign.')
    return rows

def continuum(tau,points,tolerance,omega=8500.,masses=(6,7)):
    rates=[];balances=[];nodes=[]
    a=4*.02/.12**2
    for mass,fraction in zip(masses,(.0759,.9241)):
        beta=mass*1.66053906892e-27*omega**2*.12**2/(2*1.380649e-23*500)
        # solve_bvp adds S*y/x and enforces S*y(0)=0 at the regular axis.
        def derivative(x,y):
            return np.vstack((beta*y[0],fraction/tau-y[0]/tau))
        x=np.linspace(0,1,points)
        initial=np.vstack((np.full(points,fraction),np.zeros(points)))
        result=solve_bvp(derivative,lambda left,right:np.array([left[1],right[1]]),
                         x,initial,S=np.array([[0,-1/a],[0,0]]),tol=tolerance,max_nodes=20000)
        if not result.success: raise ValueError(result.message)
        density=result.sol(np.linspace(0,1,4097))[0]
        if np.min(density)<0: raise ValueError('Negative continuum density.')
        inventory=quad(lambda x:result.sol(x)[0],0,1,epsabs=1e-12,epsrel=1e-11)[0]
        product=quad(lambda x:result.sol(x)[0],0,.5,epsabs=1e-12,epsrel=1e-11)[0]/tau
        rates.append(product);balances.append(abs(inventory/fraction-1));nodes.append(len(result.x))
    return np.array([rates[0]/sum(rates),rates[0]*tau/.0759,sum(rates)]),max(balances),nodes

def audit():
    rows=load(OUT/'results.csv');checks=[];failures=[]
    for tau in (.05,.5,5.):
        coarse,_,_=continuum(tau,65,1e-7)
        target,balance,nodes=continuum(tau,129,1e-9)
        independent_error=float(np.max(np.abs(coarse/target-1)))
        errors=[np.abs(rows[tau,n][:3]/target-1) for n in (32,64,128,256)]
        if balance>=1e-8 or independent_error>=1e-6: failures.append([tau,'continuum_resolution'])
        if np.max(errors[-1])>=.002: failures.append([tau,'finest_comparison'])
        if any((right>left+1e-9).any() for left,right in zip(errors,errors[1:])):
            failures.append([tau,'cell_refinement'])
        if any(rows[tau,n][3]>=1e-10 for n in (32,64,128,256)): failures.append([tau,'species_balance'])
        checks.append({'tau_s':tau,'continuum_observables':target.tolist(),'continuum_balance':balance,
                       'continuum_resolution_error':independent_error,'continuum_nodes':nodes,
                       'relative_errors_by_cells':dict(zip((32,64,128,256),[e.tolist() for e in errors]))})
    lines=(OUT/'results.csv').read_text().splitlines();bad=lines.copy();p=bad[1].split(',');p[2]='nan';bad[1]=','.join(p)
    stale=lines.copy();p=stale[1].split(',');p[1]='48';stale[1]=','.join(p)
    rejected=0
    with tempfile.TemporaryDirectory() as directory:
        for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],bad,stale):
            path=Path(directory)/'invalid.csv';path.write_text('\n'.join(variant)+'\n')
            try:load(path)
            except ValueError:rejected+=1
            else:raise AssertionError('Invalid persisted result accepted.')
    paths=[Path(__file__),ROOT/'scientific/continuous-extraction/steady.rs',ROOT/'scientific/continuous-extraction/reference.rs',
           ROOT/'docs/requirements/studies/S-01-EXTRACTION-CONTINUUM.md',OUT/'results.csv']
    evidence={'status':'PASS' if not failures else 'FAIL','checks':checks,'failed_checks':failures,
              'rejected_persisted_controls':rejected,'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},
              'scope':'Prescribed rotating neutral gas, distributed feed and uniform removal. No physical outlet validation.'}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps(evidence))
    if failures:raise SystemExit('Steady continuum criteria failed; retain evidence.')

if __name__=='__main__':audit()

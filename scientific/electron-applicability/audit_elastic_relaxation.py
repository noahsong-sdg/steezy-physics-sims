"""Independent quadrature and two-state adaptive temperature evolution."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import sys
import tempfile
import numpy as np
from scipy.integrate import solve_ivp
from numpy.polynomial.legendre import leggauss
from audit_electron_tensor import verified_table
ROOT=Path(__file__).resolve().parents[2]
GAS=.0430866663
DENSITY=10/(1.380649e-23*500)
m=9.1093837139e-31
M=7*1.66053906892e-27
e=1.602176634e-19
HEADER='initial_electron_ev,density_ratio,scaled_duration,steps,duration_s,electron_ev,gas_ev,max_energy_residual,max_equilibrium_crossing'.split(',')
EXPECTED=set(itertools.product((.5,2.,10.),(.01,.1,1.),(.1,1.,5.),(128,256,512)))

def load(path):
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:raise ValueError('Stale relaxation schema.')
        for item in reader:
            row=[float(item[k]) for k in HEADER];key=tuple(row[:4])
            if key not in EXPECTED or key in rows or not all(math.isfinite(v) for v in row) or min(row[4:])<0:
                raise ValueError('Invalid relaxation row.')
            rows[key]=np.array(row[4:])
    if set(rows)!=EXPECTED:raise ValueError('Incomplete relaxation campaign.')
    return rows

def coefficient(table,n):
    nodes,weights=leggauss(n);a=table[:-1,0,None];b=table[1:,0,None]
    energy=(a+b)/2+(b-a)*nodes/2;weight=(b-a)*weights/2
    sigma=np.exp(np.interp(np.log(energy),np.log(table[:,0]),np.log(table[:,1])))
    base=weight*energy*sigma*np.sqrt(2*e*energy/m)*2*np.sqrt(energy)/math.sqrt(math.pi)
    def exchange(te,tg):
        tr=te+m/M*tg
        integral=np.sum(base*np.exp(-energy/tr))/tr**1.5
        return 2*m*M/(m+M)**2*(te-tg)/tr*integral
    return exchange

def audit(directory):
    table=verified_table(directory);rows=load(directory/'elastic-relaxation.csv');rate=coefficient(table,64);coarse=coefficient(table,32)
    failures=[];checks=[];max_quad=0.;max_time=0.
    minimum=(.01*.5+GAS)/1.01
    for te in np.geomspace(minimum,10.,50):
        difference=abs(coarse(te,0.)/rate(te,0.)-1);max_quad=max(max_quad,difference)
    if max_quad>=1e-8:failures.append(['quadrature'])
    for te0,r in itertools.product((.5,2.,10.),(.01,.1,1.)):
        tau=(te0-GAS)/((1+r)*2/3*DENSITY*rate(te0,GAS));scale=te0-GAS
        def rhs(t,state):
            power=2/3*DENSITY*rate(*state)
            return [-power,r*power]
        refs=[solve_ivp(rhs,(0,5*tau),[te0,GAS],method='DOP853',rtol=tol,atol=tol*1e-2,dense_output=True) for tol in (1e-9,1e-11)]
        if not all(result.success for result in refs):raise ValueError('Independent time integration failed.')
        for duration in (.1,1.,5.):
            expected=refs[1].sol(duration*tau);reference_change=float(np.max(np.abs(refs[0].sol(duration*tau)-expected))/scale)
            max_time=max(max_time,reference_change)
            if reference_change>=1e-7:failures.append([te0,r,duration,'reference_time'])
            data=[rows[te0,r,duration,n] for n in (128,256,512)]
            errors=[float(np.max(np.abs(v[1:3]-expected))/scale) for v in data]
            differences=[float(np.max(np.abs(data[i][1:3]-data[i+1][1:3]))/scale) for i in (0,1)]
            for v in data:
                energy=abs((r*v[1]+v[2])/(r*te0+GAS)-1)
                if energy>=1e-12 or v[3]>=1e-12 or v[4]!=0 or abs(v[0]/(duration*tau)-1)>=1e-8:
                    failures.append([te0,r,duration,'ledger_or_duration'])
                if not ((r*te0+GAS)/(1+r)<=v[1]<=te0 and GAS<=v[2]<=v[1]):failures.append([te0,r,duration,'temperature_order'])
            if errors[-1]>=.002 or differences[-1]>=.002 or differences[-1]>differences[0]+1e-10:
                failures.append([te0,r,duration,'time_accuracy'])
            checks.append(dict(te0=te0,r=r,duration=duration,reference=expected.tolist(),normalized_errors=errors,refinement=differences))
    lines=(directory/'elastic-relaxation.csv').read_text().splitlines();nan=lines.copy();parts=nan[1].split(',');parts[5]='nan';nan[1]=','.join(parts)
    wrong=lines.copy();wrong[1]='3,'+wrong[1].split(',',1)[1];rejected=0
    with tempfile.TemporaryDirectory() as temporary:
        for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],nan,wrong):
            p=Path(temporary)/'bad.csv';p.write_text('\n'.join(variant)+'\n')
            try:load(p)
            except ValueError:rejected+=1
            else:raise AssertionError('Malformed relaxation output accepted.')
    paths=[Path(__file__),*(ROOT/'scientific/electron-applicability'/name for name in ('elastic_relaxation.rs','thermal_exchange.rs','elastic_cooling.rs','electron_tensor.rs','audit_electron_tensor.py')),
        ROOT/'docs/requirements/studies/S-01-ELASTIC-RELAXATION.md',directory/'momentum_transfer.csv',directory/'momentum_transfer.html',directory/'inventory.json',directory/'elastic-relaxation.csv']
    evidence=dict(status='PASS' if not failures else 'FAIL',rows=len(rows),checks=checks,failed_checks=failures,max_quadrature_difference=max_quad,
        max_adaptive_time_difference=max_time,rejected_persisted_controls=rejected,
        scope='Closed fixed-density, maintained Maxwellian, supplied-window elastic relaxation only. No complete physical cooling or discharge admission.',
        sha256={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    (directory/'elastic-relaxation-evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k not in ('checks','sha256')}))
    print('Maximum fine normalized temperature error:',max(c['normalized_errors'][-1] for c in checks))
    if failures:raise SystemExit('Relaxation criteria failed; retain evidence.')
if __name__=='__main__':
    if len(sys.argv)!=2:raise SystemExit('Supply restricted data directory.')
    audit(Path(sys.argv[1]))

"""Independent finite-population moment evolution for cross-species collisions."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
import numpy as np
from scipy.linalg import expm
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-mixture-relaxation-20261130'
HEADER='mass_id,particles,alpha,key,time,collisions,temperature_a,temperature_b,species_momentum_square_per_particle,energy_error,momentum_error'.split(',')
EXPECTED=set(itertools.product(range(2),(512,8192),(1.,2.),range(1,17),(0.,1.,5.)))

def load(path):
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:raise ValueError('Stale mixture schema.')
        for item in reader:
            row=np.array([float(item[k]) for k in HEADER]);key=tuple(row[:5])
            if key not in EXPECTED or key in rows or not np.isfinite(row).all() or np.min(row[5:])<0:
                raise ValueError('Invalid mixture row.')
            if row[5]!=int(row[5]):raise ValueError('Noninteger collision count.')
            rows[key]=row[5:]
    if set(rows)!=EXPECTED:raise ValueError('Incomplete mixture campaign.')
    return rows

def exact(mass_id,n,alpha,time):
    ma,mb=((1.,1.),(6.,7.))[mass_id];na=nb=n/2;total=ma+mb;mu=ma*mb/total
    cosine=(alpha-1)/(alpha+1);rate=n/2
    def derivative(state):
        a,b,s=state
        energy=rate*mu*(cosine-1)/total*(2*a/na-2*b/nb-(mb-ma)*s/(na*nb*ma*mb))
        momentum=2*rate*(1-cosine)*(-mu*s*(1/(na*ma)+1/(nb*mb))
                    +mu**2*(2*a/(na*ma)+2*b/(nb*mb)+2*s/(na*nb*ma*mb)))
        return np.array([energy,-energy,momentum])
    matrix=np.column_stack([derivative(v) for v in np.eye(3)])
    state=expm(matrix*time)@np.array([3*na,.75*nb,0.])
    if abs(state[:2].sum()/(3.75*na)-1)>1e-12:raise AssertionError('Reference energy not conserved.')
    return np.array([n*time/2,2*state[0]/(3*na),2*state[1]/(3*nb),state[2]/n])

def event_order_valid(rows):
    return all(key[4]==0 or row[0]>=rows[(*key[:4],0. if key[4]==1 else 1.)][0]
               for key,row in rows.items())

def audit():
    rows=load(OUT/'results.csv');failures=[];checks=[];precision=[]
    max_energy=max(v[4] for v in rows.values());max_momentum=max(v[5] for v in rows.values())
    if max_energy>=1e-11 or max_momentum>=1e-11:failures.append(['conservation'])
    for key,row in rows.items():
        if abs(row[1]+row[2]-2.5)>1e-11:failures.append([*key,'independent_energy'])
        if key[4]==0 and (row[0]!=0 or max(abs(row[1]-2),abs(row[2]-.5),row[3])>=1e-12):
            failures.append([*key,'initial_moments'])
    if not event_order_valid(rows):failures.append(['event_order'])
    for mass_id,n,alpha,time in itertools.product(range(2),(512,8192),(1.,2.),(0.,1.,5.)):
        values=np.array([rows[mass_id,n,alpha,key,time][:4] for key in range(1,17)])
        target=exact(mass_id,n,alpha,time);mean=values.mean(axis=0);se=values.std(axis=0,ddof=1)/4
        errors=np.abs(mean-target);limits=6*se+.002*np.maximum(1,np.abs(target))
        if (errors>limits).any():failures.append([mass_id,n,alpha,time,'moment_or_count_agreement'])
        checks.append({'mass_id':mass_id,'particles':n,'alpha':alpha,'time':time,'mean':mean.tolist(),
                       'reference':target.tolist(),'standard_errors':se.tolist(),'absolute_errors':errors.tolist(),'budgets':limits.tolist()})
        if n==8192 and time==5:
            ratio=6*se[1:3]/1.25
            if (ratio>=.05).any():failures.append([mass_id,alpha,'temperature_precision'])
            precision.append({'mass_id':mass_id,'alpha':alpha,'six_se_over_equilibrium_temperature':ratio.tolist()})
    lines=(OUT/'results.csv').read_text().splitlines();nan=lines.copy();parts=nan[1].split(',');parts[6]='nan';nan[1]=','.join(parts)
    stale=lines.copy();parts=stale[1].split(',');parts[1]='1024';stale[1]=','.join(parts)
    fractional=lines.copy();parts=fractional[1].split(',');parts[5]='0.5';fractional[1]=','.join(parts)
    rejected=0
    with tempfile.TemporaryDirectory() as directory:
        for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],nan,stale,fractional):
            path=Path(directory)/'invalid.csv';path.write_text('\n'.join(variant)+'\n')
            try:load(path)
            except ValueError:rejected+=1
            else:raise AssertionError('Invalid persisted mixture output accepted.')
    paths=[Path(__file__),ROOT/'scientific/continuous-extraction/test_mixture_relaxation.py',ROOT/'scientific/continuous-extraction/mixture_relaxation.rs',ROOT/'scientific/continuous-extraction/neutral_collision_law.rs',
           ROOT/'scientific/continuous-extraction/neutral_closed_cell.rs',ROOT/'scientific/rust-particles/src/random.rs',
           ROOT/'docs/requirements/studies/S-01-MIXTURE-RELAXATION.md',OUT/'results.csv',OUT/'performance.log']
    evidence={'status':'PASS' if not failures else 'FAIL','rows':len(rows),'checks':checks,'precision':precision,
              'max_energy_error':max_energy,'max_momentum_error':max_momentum,'failed_checks':failures,
              'rejected_persisted_controls':rejected,'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},
              'scope':'Constant-frequency homogeneous conditional mixture. No admitted physical collision rates or discharge closure.'}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n');print(json.dumps(evidence))
    if failures:raise SystemExit('Mixture criteria failed; preserve evidence.')
if __name__=='__main__':audit()

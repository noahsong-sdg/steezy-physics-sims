"""Closed-form annular comparison of Rust quadrature and production current solve."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import subprocess
import tempfile
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-annular-electrical-20261130'
RUST='current_a,omega_rad_s,magnetic_t,sigma0_s_m,intervals,voltage_v,heat_w,torque_nm,mechanical_w,hall_pressure_pa,power_residual_w'.split(',')
TS='current_a,omega_rad_s,magnetic_t,sigma0_s_m,radial_cells,current_error_a,potential_error_v,heat_error_w,torque_error_nm,mechanical_error_w,electrode_error_w,energy_residual_w'.split(',')
CASES=tuple(itertools.product((-.03,0.,.03),(-10000.,0.,10000.),(0.,.05,.5),(.1,1.,10.)))

def load(path,header,resolutions):
    rows={};expected=set(case+(n,) for case,n in itertools.product(CASES,resolutions))
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=header: raise ValueError('Annular schema mismatch.')
        for item in reader:
            values=[float(item[k]) for k in header];key=tuple(values[:5])
            if key not in expected or key in rows or not all(math.isfinite(v) for v in values):
                raise ValueError('Invalid or duplicate annular result.')
            rows[key]=np.array(values[5:])
        if set(rows)!=expected: raise ValueError('Incomplete annular campaign.')
    return rows

def exact(case):
    current,omega,b,sigma0=case;ri=.036;ro=.12;length=.8
    beta=1.602176634e-19*b/(9.1093837139e-31*1e10);p=sigma0/(1+beta*beta)
    resistance=math.log(ro/ri)/(2*math.pi*length*p)
    torque=-current*b*(ro*ro-ri*ri)/2
    return np.array([current*resistance-omega*b*(ro*ro-ri*ri)/2,current*current*resistance,
                     torque,omega*torque,current*b*beta*math.log(ro/ri)/(2*math.pi*length)])

def audit():
    rust=load(OUT/'rust.csv',RUST,(32,128,512));ts=load(OUT/'typescript.csv',TS,(4,16,64))
    max_relative=0.;max_zero=0.;max_power=0.;failures=[]
    for case in CASES:
        target=exact(case);errors=[]
        for n in (32,128,512):
            actual=rust[case+(n,)];difference=np.abs(actual[:5]-target)
            relative=difference[target!=0]/np.abs(target[target!=0]);zeros=difference[target==0]
            errors.append(np.array([abs(a/e-1) if e!=0 else abs(a) for a,e in zip(actual[:5],target)]))
            if n==512:
                max_relative=max(max_relative,float(relative.max()) if len(relative) else 0.)
                max_zero=max(max_zero,float(zeros.max()) if len(zeros) else 0.)
                if (relative>=1e-8).any() or (zeros>=1e-11).any(): failures.append({'case':case,'criterion':'finest_closed_form'})
            power_scale=max(abs(case[0]*actual[0]),abs(actual[1]),abs(actual[3]))
            power_error=abs(actual[5])/power_scale if power_scale else abs(actual[5])
            max_power=max(max_power,power_error)
            if power_error>=1e-10 or (power_scale==0 and actual[5]!=0): failures.append({'case':case,'criterion':'power_ledger','intervals':n})
        if (errors[1]>errors[0]+1e-12).any() or (errors[2]>errors[1]+1e-12).any():
            failures.append({'case':case,'criterion':'refinement_decrease'})
    maxima=np.max(np.abs(list(ts.values())),axis=0)
    budgets=np.array([1e-10,1e-8,1e-9,1e-9,1e-9,1e-9,1e-9])
    for key,value in ts.items():
        if (np.abs(value)>budgets).any(): failures.append({'case_and_grid':key,'criterion':'production_solver','errors':value.tolist()})
    with tempfile.TemporaryDirectory() as temporary:
        rejected=0
        for name,header,resolutions in (('rust.csv',RUST,(32,128,512)),('typescript.csv',TS,(4,16,64))):
            lines=(OUT/name).read_text().splitlines();nan=lines.copy();parts=nan[1].split(',');parts[5]='nan';nan[1]=','.join(parts)
            stale=lines.copy();parts=stale[1].split(',');parts[4]='8';stale[1]=','.join(parts)
            for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],nan,stale):
                path=Path(temporary)/name;path.write_text('\n'.join(variant)+'\n')
                try: load(path,header,resolutions)
                except ValueError: rejected+=1
                else: raise AssertionError('Invalid persisted annular case accepted.')
    paths=[Path(__file__),ROOT/'scientific/electrical-boundaries/annular.rs',ROOT/'scripts/study-annular-electrical.ts',
        ROOT/'src/fuel-current.ts',ROOT/'docs/requirements/studies/S-01-ANNULAR-ELECTRICAL.md',OUT/'rust.csv',OUT/'typescript.csv']
    evidence={'status':'ANNULAR_ELECTRICAL_PASS' if not failures else 'ANNULAR_ELECTRICAL_FAIL',
        'rust_rows':len(rust),'production_solver_rows':len(ts),'max_finest_rust_relative_error':max_relative,
        'max_finest_rust_zero_absolute_error':max_zero,'max_rust_normalized_power_residual':max_power,
        'production_maxima':dict(zip(TS[5:],maxima.tolist())),'failed_checks':failures,'rejected_persisted_controls':rejected,
        'scope':'Synthetic homogeneous axisymmetric annulus. No lithium conductivity or discharge qualification.',
        'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k!='sha256'}))
    if failures: raise SystemExit('Annular electrical criteria failed; preserve evidence.')

if __name__=='__main__': audit()

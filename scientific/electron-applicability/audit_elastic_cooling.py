"""Independent cold-target quadrature and energy-window diagnostics."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import numpy as np
from scipy.integrate import quad
from scipy.special import gammainc
from audit_electron_tensor import verified_table

ROOT=Path(__file__).resolve().parents[2]
MASS=9.1093837139e-31
TARGET=7*1.66053906892e-27
E=1.602176634e-19
TEMPERATURES=(.5,1.,2.,5.,10.,20.)
EXPECTED=set(itertools.product(TEMPERATURES,(0,1),(128,256,512)))
HEADER=['temperature_ev','log_interpolation','intervals','cooling_ev_m3_s']

def load(path):
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:raise ValueError('Stale cooling schema.')
        for item in reader:
            row=[float(item[k]) for k in HEADER];key=tuple(row[:3])
            if key not in EXPECTED or key in rows or not all(math.isfinite(x) for x in row) or row[3]<=0:
                raise ValueError('Invalid cooling row.')
            rows[key]=row[3]
    if set(rows)!=EXPECTED:raise ValueError('Incomplete cooling campaign.')
    return rows

def compare(rows,table):
    checks=[];failures=[]
    for t,log in itertools.product(TEMPERATURES,(0,1)):
        def integrand(x):
            sigma=float(np.exp(np.interp(np.log(x),np.log(table[:,0]),np.log(table[:,1])))) if log else float(np.interp(x,table[:,0],table[:,1]))
            f=2*math.sqrt(x)*math.exp(-x/t)/(math.sqrt(math.pi)*t**1.5)
            return 2*MASS/TARGET*x*sigma*math.sqrt(2*E*x/MASS)*f
        reference=sum(quad(integrand,a,b,epsabs=1e-35,epsrel=1e-11)[0] for a,b in zip(table[:-1,0],table[1:,0]))
        fine=rows[t,log,512];error=abs(fine/reference-1);refinement=abs(rows[t,log,256]/fine-1)
        checks.append(dict(temperature_ev=t,log_interpolation=log,reference=reference,relative_error=error,refinement=refinement))
        if error>=1e-6 or refinement>=1e-6:failures.append([t,log])
    return checks,failures

def audit(directory,binary):
    # Reuse the source-chain verifier before reading the restricted table.
    table=verified_table(directory)
    rows=load(directory/'elastic-cooling.csv');checks,failures=compare(rows,table)
    a,b=table[0,0],table[-1,0]
    fractions=[dict(temperature_ev=t,number=float(gammainc(1.5,b/t)-gammainc(1.5,a/t)),
        energy=float(gammainc(2.5,b/t)-gammainc(2.5,a/t)),
        constant_sigma_cooling_weight=float(gammainc(3,b/t)-gammainc(3,a/t))) for t in TEMPERATURES]
    with tempfile.TemporaryDirectory() as temporary:
        temp=Path(temporary);source=temp/'constant.csv';source.write_text(f'energy_ev,cross_section_m2\n{a},1e-20\n{b},1e-20\n')
        result=subprocess.run([str(binary),str(source)],check=True,capture_output=True,text=True)
        synthetic=temp/'synthetic.csv';synthetic.write_text(result.stdout);control=load(synthetic);errors=[]
        for t in TEMPERATURES:
            coefficient=2*MASS/TARGET*1e-20*math.sqrt(2*E/MASS)*4*t**1.5/math.sqrt(math.pi)
            expected=coefficient*(gammainc(3,b/t)-gammainc(3,a/t))
            for log in (0,1):errors.append(abs(control[t,log,512]/expected-1))
        if max(errors)>=1e-6:failures.append(['constant_cross_section'])
        lines=(directory/'elastic-cooling.csv').read_text().splitlines();nan=lines.copy();nan[1]=nan[1].rsplit(',',1)[0]+',nan'
        wrong=lines.copy();wrong[1]='3,'+wrong[1].split(',',1)[1]
        rejected=0
        for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],nan,wrong):
            path=temp/'invalid.csv';path.write_text('\n'.join(variant)+'\n')
            try:load(path)
            except ValueError:rejected+=1
            else:raise AssertionError('Malformed cooling output accepted.')
    paths=[Path(__file__),ROOT/'scientific/electron-applicability/elastic_cooling.rs',ROOT/'scientific/electron-applicability/electron_tensor.rs',
        ROOT/'scientific/electron-applicability/audit_electron_tensor.py',ROOT/'docs/requirements/studies/S-01-ELASTIC-COOLING-WINDOW.md',
        directory/'momentum_transfer.csv',directory/'momentum_transfer.html',directory/'inventory.json',directory/'elastic-cooling.csv',binary]
    evidence=dict(status='PASS' if not failures else 'FAIL',rows=len(rows),checks=checks,failed_checks=failures,
        max_constant_sigma_error=max(errors),rejected_persisted_controls=rejected,window_fractions=fractions,
        scope='Cold stationary targets; leading heavy-mass approximation; assumed Maxwellian; supplied window only. No full cooling or discharge admission.',
        sha256={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    (directory/'elastic-cooling-evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k not in ('sha256','checks')}))
    if failures:raise SystemExit('Cooling criteria failed; retain evidence.')

if __name__=='__main__':
    if len(sys.argv)!=3:raise SystemExit('Supply restricted directory and cooling executable.')
    audit(*(Path(x) for x in sys.argv[1:]))

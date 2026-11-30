"""Independent relative-speed integration for Maxwellian elastic exchange."""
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
M=7*1.66053906892e-27
m=9.1093837139e-31
e=1.602176634e-19
TEMPS=(.5,1.,2.,5.,10.,20.)
GAS=(0.,.0430866663,.5,2.,20.)
HEADER=['electron_temperature_ev','gas_temperature_ev','log_interpolation','intervals','exchange_ev_m3_s']
EXPECTED=set(itertools.product(TEMPS,GAS,(0,1),(128,256,512)))

def load(path):
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:raise ValueError('Stale thermal-exchange schema.')
        for item in reader:
            row=[float(item[k]) for k in HEADER];key=tuple(row[:4])
            if key not in EXPECTED or key in rows or not all(math.isfinite(x) for x in row):raise ValueError('Invalid thermal-exchange row.')
            rows[key]=row[4]
    if set(rows)!=EXPECTED:raise ValueError('Incomplete thermal-exchange campaign.')
    return rows

def reference(table,te,tg,log):
    variance=e*(te/m+tg/M);mu=m*M/(m+M)
    def integrand(speed):
        energy=m*speed**2/(2*e)
        sigma=float(np.exp(np.interp(np.log(energy),np.log(table[:,0]),np.log(table[:,1])))) if log else float(np.interp(energy,table[:,0],table[:,1]))
        density=math.sqrt(2/math.pi)*speed**2/variance**1.5*math.exp(-speed**2/(2*variance))
        return mu*(te-tg)/((m+M)*variance)*speed**3*sigma*density
    speeds=np.sqrt(2*e*table[:,0]/m)
    return sum(quad(integrand,a,b,epsabs=1e-35,epsrel=1e-11)[0] for a,b in zip(speeds[:-1],speeds[1:]))

def audit(directory,binary):
    table=verified_table(directory);rows=load(directory/'thermal-exchange.csv');checks=[];failures=[]
    for te,tg,log in itertools.product(TEMPS,GAS,(0,1)):
        expected=reference(table,te,tg,log);fine=rows[te,tg,log,512]
        if te==tg:
            if any(rows[te,tg,log,n]!=0 for n in (128,256,512)):failures.append([te,tg,log,'equilibrium'])
            error=refinement=0.
        else:
            error=abs(fine/expected-1);refinement=abs(rows[te,tg,log,256]/fine-1)
            if error>=1e-6 or refinement>=1e-6 or fine*(te-tg)<=0:failures.append([te,tg,log,'agreement_or_sign'])
        checks.append(dict(te=te,tg=tg,log=log,relative_error=error,refinement=refinement))
    with tempfile.TemporaryDirectory() as temporary:
        temp=Path(temporary);source=temp/'constant-frequency.csv';sigma_v=1e-14
        source.write_text('energy_ev,cross_section_m2\n'+'\n'.join(f'{x},{sigma_v/math.sqrt(2*e*x/m)}' for x in table[:,0])+'\n')
        result=subprocess.run([str(binary),str(source)],check=True,capture_output=True,text=True)
        control=temp/'control.csv';control.write_text(result.stdout);synthetic=load(control);errors=[]
        for te,tg in itertools.product(TEMPS,GAS):
            tr=te+m/M*tg;fraction=gammainc(2.5,table[-1,0]/tr)-gammainc(2.5,table[0,0]/tr)
            expected=3*m*M/(m+M)**2*sigma_v*(te-tg)*fraction
            if expected:errors.append(abs(synthetic[te,tg,1,512]/expected-1))
        if max(errors)>=1e-6:failures.append(['constant_frequency'])
        lines=(directory/'thermal-exchange.csv').read_text().splitlines();nan=lines.copy();nan[1]=nan[1].rsplit(',',1)[0]+',nan'
        wrong=lines.copy();wrong[1]='3,'+wrong[1].split(',',1)[1];rejected=0
        for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],nan,wrong):
            bad=temp/'bad.csv';bad.write_text('\n'.join(variant)+'\n')
            try:load(bad)
            except ValueError:rejected+=1
            else:raise AssertionError('Malformed thermal-exchange output accepted.')
    paths=[Path(__file__),ROOT/'scientific/electron-applicability/thermal_exchange.rs',ROOT/'scientific/electron-applicability/elastic_cooling.rs',
           ROOT/'scientific/electron-applicability/electron_tensor.rs',ROOT/'scientific/electron-applicability/audit_electron_tensor.py',
           ROOT/'docs/requirements/studies/S-01-THERMAL-EXCHANGE-WINDOW.md',directory/'momentum_transfer.csv',directory/'momentum_transfer.html',directory/'inventory.json',directory/'thermal-exchange.csv',binary]
    evidence=dict(status='PASS' if not failures else 'FAIL',rows=len(rows),checks=checks,failed_checks=failures,
        constant_frequency_max_relative_error=max(errors),rejected_persisted_controls=rejected,
        scope='Separate Maxwellians; no mean drift; conditional CM momentum-transfer interpretation; supplied window only. No discharge admission.',
        sha256={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    (directory/'thermal-exchange-evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k not in ('sha256','checks')}))
    print('Maximum independent error:',max(c['relative_error'] for c in checks),'maximum refinement:',max(c['refinement'] for c in checks))
    if failures:raise SystemExit('Thermal-exchange criteria failed; retain evidence.')
if __name__=='__main__':
    if len(sys.argv)!=3:raise SystemExit('Supply restricted directory and thermal-exchange executable.')
    audit(Path(sys.argv[1]),Path(sys.argv[2]))

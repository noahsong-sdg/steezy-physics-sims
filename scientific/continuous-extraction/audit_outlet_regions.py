"""Audit conditional outlet-region sensitivity and retained species balances."""
import csv
import hashlib
import itertools
import json
from pathlib import Path
import tempfile
import numpy as np
from audit_steady import continuum
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-outlet-regions-20261130'
HEADER='tau_s,width,cells,purity,recovery,product_rate,inventory,balance,steady_error'.split(',')
CASES=set(itertools.product((.05,.5,5.),(.125,.25,.5),(32,64,128,256)))
def load(path):
    result={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:raise ValueError('Stale outlet-region schema.')
        for row in reader:
            values=np.array([float(row[k]) for k in HEADER]);key=tuple(values[:3])
            if key not in CASES or key in result or not np.isfinite(values).all():raise ValueError('Invalid outlet-region case.')
            if not 0<=values[3]<=1 or not 0<=values[4]<=1 or np.min(values[5:])<0 or values[5]*values[6]==0:
                raise ValueError('Outlet-region value outside its physical domain.')
            result[key]=values[3:]
    if set(result)!=CASES:raise ValueError('Incomplete outlet-region campaign.')
    return result

def audit():
    rows=load(OUT/'results.csv');checks=[];failures=[];finest=[]
    for tau,w in itertools.product((.05,.5,5.),(.125,.25,.5)):
        fine=rows[tau,w,256];previous=rows[tau,w,128]
        refinement=float(np.max(np.abs(previous[:4]/fine[:4]-1)))
        if refinement>=.002:failures.append([tau,w,'refinement'])
        for n in (32,64,128,256):
            value=rows[tau,w,n]
            if value[4]>=1e-9:failures.append([tau,w,n,'species_ledger'])
            if value[5]>=1e-8:failures.append([tau,w,n,'steady_outflow'])
        check={'tau_s':tau,'width':w,'max_refinement_relative_error':refinement}
        if w==.5:
            target,_,_=continuum(tau,129,1e-9)
            error=float(np.max(np.abs(fine[:3]/target-1)))
            check['uniform_continuum_relative_error']=error
            if error>=.002:failures.append([tau,w,'uniform_continuum'])
        checks.append(check)
        finest.append({'tau_s':tau,'width':w,**dict(zip(HEADER[3:],fine.tolist())),
                       'actual_mean_residence_s':fine[3]*tau})
    lines=(OUT/'results.csv').read_text().splitlines();nan=lines.copy();parts=nan[1].split(',');parts[3]='nan';nan[1]=','.join(parts)
    stale=lines.copy();parts=stale[1].split(',');parts[1]='0.1';stale[1]=','.join(parts)
    rejected=0
    with tempfile.TemporaryDirectory() as directory:
        for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],nan,stale):
            path=Path(directory)/'invalid.csv';path.write_text('\n'.join(variant)+'\n')
            try:load(path)
            except ValueError:rejected+=1
            else:raise AssertionError('Invalid persisted outlet result accepted.')
    paths=[Path(__file__),ROOT/'scientific/continuous-extraction/outlet_regions.rs',ROOT/'scientific/continuous-extraction/reference.rs',
           ROOT/'scientific/continuous-extraction/audit_steady.py',ROOT/'docs/requirements/studies/S-01-OUTLET-REGIONS.md',OUT/'results.csv']
    evidence={'status':'PASS' if not failures else 'FAIL','rows':len(rows),'checks':checks,'finest':finest,
              'failed_checks':failures,'rejected_persisted_controls':rejected,
              'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},
              'scope':'Conditional finite radial removal regions. No physical outlet or device validation.'}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps(evidence))
    if failures:raise SystemExit('Outlet-region criteria failed; retain evidence.')
if __name__=='__main__':audit()

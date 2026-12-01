"""Compare retained finite-region results with independent continuum collocation."""
import hashlib
import itertools
import json
from pathlib import Path
import numpy as np
from audit_outlet_regions import load, OUT as ORIGINAL
from outlet_continuum import continuum
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-outlet-continuum-20261130'

def audit():
    original=json.loads((ORIGINAL/'evidence.json').read_text())
    csv_path=ORIGINAL/'results.csv'
    if hashlib.sha256(csv_path.read_bytes()).hexdigest()!=original['sha256'][str(csv_path.relative_to(ROOT))]:
        raise ValueError('Retained Rust results changed.')
    rows=load(csv_path);checks=[];failures=[]
    for tau,width in itertools.product((.05,.5,5.),(.125,.25,.5)):
        coarse,_=continuum(tau,width,33,1e-7)
        target,diagnostics=continuum(tau,width,65,1e-9)
        resolution=float(np.max(np.abs(coarse/target-1)))
        errors=[np.abs(rows[tau,width,n][:4]/target-1) for n in (32,64,128,256)]
        if resolution>=1e-6:failures.append([tau,width,'continuum_resolution'])
        if diagnostics['species_balance']>=1e-8 or diagnostics['boundary_residual']>=1e-8:
            failures.append([tau,width,'continuum_balance_or_interface'])
        if np.max(errors[-1])>=.002:failures.append([tau,width,'finest_comparison'])
        if any((right>left+1e-9).any() for left,right in zip(errors,errors[1:])):
            failures.append([tau,width,'refinement_decrease'])
        checks.append({'tau_s':tau,'width':width,'continuum_observables':target.tolist(),
                       'continuum_resolution_error':resolution,**diagnostics,
                       'relative_errors_by_cells':dict(zip((32,64,128,256),[e.tolist() for e in errors]))})
    paths=[Path(__file__),ROOT/'scientific/continuous-extraction/outlet_continuum.py',
           ROOT/'scientific/continuous-extraction/audit_outlet_regions.py',ROOT/'docs/requirements/studies/S-01-OUTLET-CONTINUUM.md',
           ORIGINAL/'evidence.json',csv_path,OUT/'initial-test.py',OUT/'initial-protocol.md',OUT/'initial-test-failure.log']
    evidence={'status':'PASS' if not failures else 'FAIL','checks':checks,'failed_checks':failures,
              'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},
              'scope':'Conditional continuum verification. No physical outlet or device validation.'}
    OUT.mkdir(exist_ok=True)
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps(evidence))
    if failures:raise SystemExit('Finite-region continuum criteria failed; retain evidence.')
if __name__=='__main__':audit()

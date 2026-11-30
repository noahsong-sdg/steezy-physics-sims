"""Preserve and check the declared thermal refinement without changing old results."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import subprocess
import time
from audit_drag_thermal import ROOT,OUT,HEADER


def load(path):
    expected={(64.,f,1.,n,s) for f,(n,s) in itertools.product((0.,.5,1.),((128,8192),(256,4096),(256,8192)))}
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Stale thermal refinement schema.')
        for item in reader:
            if None in item or any(v is None for v in item.values()):
                raise ValueError('Invalid thermal refinement width.')
            row={k:float(v) for k,v in item.items()}
            key=tuple(row[k] for k in HEADER[:5])
            if key not in expected or key in rows or any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Invalid or duplicate thermal refinement.')
            rows[key]=row
    if set(rows)!=expected:
        raise ValueError('Incomplete thermal refinement.')
    return rows


def run():
    receipt=OUT/'thermal-refinement.json'
    if receipt.exists():
        raise ValueError('Preserve the existing refinement.')
    paths=[Path(__file__),OUT/'drag-thermal-refinement',ROOT/'docs/requirements/studies/S-01-DRAG-THERMAL-REFINEMENT.md']
    paths += [ROOT/'scientific/continuous-extraction'/name for name in ('thermal.rs','drag_thermal_refinement.rs','coupled.rs','reference.rs','audit_drag_thermal.py')]
    result=dict(status='RUNNING',sha256={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    receipt.write_text(json.dumps(result,indent=2)+'\n')
    start=time.monotonic()
    with (OUT/'thermal-refinement.csv').open('x') as stream,(OUT/'thermal-refinement.stderr').open('x') as error:
        child=subprocess.run([str(OUT/'drag-thermal-refinement')],stdout=stream,stderr=error,check=False)
    result.update(elapsed_s=time.monotonic()-start,returncode=child.returncode)
    result['sha256']['output/graduate-end-loss-20261130/thermal-refinement.csv']=hashlib.sha256((OUT/'thermal-refinement.csv').read_bytes()).hexdigest()
    if child.returncode:
        result['status']='RUN_FAILED';receipt.write_text(json.dumps(result,indent=2)+'\n')
        raise RuntimeError('Thermal refinement failed; preserve the output.')
    rows=load(OUT/'thermal-refinement.csv')
    comparisons=[]
    fields=('temperature_k','omega_rad_s','purity','recovery','product_kg_s')
    for fraction in (0.,.5,1.):
        fine=rows[64.,fraction,1.,256,8192]
        for dimension,n,s in [('space',128,8192),('time',256,4096)]:
            coarse=rows[64.,fraction,1.,n,s]
            errors={k:abs(coarse[k]/fine[k]-1) for k in fields}
            comparisons.append(dict(drag_fraction=fraction,dimension=dimension,errors=errors,passed=max(errors.values())<.01))
    balance_pass=all(max(r[k] for k in ('species_error','momentum_error','energy_error'))<1e-10 and r['numerical_fraction']<.01 for r in rows.values())
    result.update(status='THERMAL_REFINEMENT_PASS' if balance_pass and all(c['passed'] for c in comparisons) else 'THERMAL_REFINEMENT_LIMIT',
                  comparisons=comparisons,balances_passed=balance_pass,
                  finest=[rows[64.,f,1.,256,8192] for f in (0.,.5,1.)],qualified=False,app_integration_allowed=False)
    receipt.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='sha256'},indent=2))


if __name__=='__main__':
    run()

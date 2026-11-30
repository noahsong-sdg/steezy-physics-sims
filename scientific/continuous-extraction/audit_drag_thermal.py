"""Check drag-work partition, declared refinement, and executed provenance."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-end-loss-20261130'
HEADER=('current_multiplier,drag_fraction,conductance_w_k,cells,steps,temperature_k,peak_temperature_k,'
        'omega_rad_s,purity,recovery,product_kg_s,neutral_drive_w,returned_drag_w,exported_drag_w,'
        'wall_cooling_w,species_error,momentum_error,energy_error,numerical_fraction').split(',')
CASES={(m,f,g) for m,f,g in itertools.product((1.,64.),(0.,.5,1.),(0.,1.)) if m==64 or g==1}
LEVELS=((32,2048),(64,2048),(128,512),(128,1024),(128,2048))


def load(path):
    expected={(*case,*level) for case,level in itertools.product(CASES,LEVELS)}
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Stale drag-thermal schema.')
        for item in reader:
            if None in item or any(v is None for v in item.values()):
                raise ValueError('Invalid thermal row width.')
            row={k:float(v) for k,v in item.items()}
            key=tuple(row[k] for k in HEADER[:5])
            if key not in expected or key in rows or any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Invalid or duplicate thermal result.')
            if min(row[k] for k in ('temperature_k','peak_temperature_k','purity','product_kg_s'))<=0:
                raise ValueError('Invalid thermal/product domain.')
            if not 0<row['purity']<1 or not 0<=row['recovery']<=1:
                raise ValueError('Invalid product fractions.')
            if min(row[k] for k in ('returned_drag_w','exported_drag_w','species_error','momentum_error','energy_error','numerical_fraction'))<0:
                raise ValueError('Invalid energy ledger domain.')
            rows[key]=row
    if set(rows)!=expected:
        raise ValueError('Incomplete drag-thermal campaign.')
    return rows


def analyse(rows):
    failures=[]
    for key,r in rows.items():
        total=r['returned_drag_w']+r['exported_drag_w']
        fraction=r['drag_fraction']
        if not math.isclose(r['returned_drag_w'],fraction*total,rel_tol=1e-12,abs_tol=1e-12):
            raise ValueError('Drag work is not partitioned consistently.')
        if r['conductance_w_k']==0 and r['wall_cooling_w']!=0:
            raise ValueError('Zero wall conductance removes energy.')
        if r['peak_temperature_k']<max(500.,r['temperature_k']):
            raise ValueError('Peak temperature does not bound the trajectory.')
        if max(r[k] for k in ('species_error','momentum_error','energy_error'))>=1e-10 or r['numerical_fraction']>=.01:
            failures.append(key)
    fields=('temperature_k','omega_rad_s','purity','recovery','product_kg_s')
    comparisons=[]
    cases=[]
    for key in sorted(CASES):
        fine=rows[(*key,128,2048)]
        checks=[]
        for dimension,level in [('space',(64,2048)),('time',(128,1024))]:
            coarse=rows[(*key,*level)]
            errors={name:abs(coarse[name]/fine[name]-1) for name in fields}
            passed=max(errors.values())<.01
            checks.append(passed)
            comparisons.append(dict(case=key,dimension=dimension,errors=errors,passed=passed))
        cases.append(dict(**fine,numerically_passed=all(checks) and not any(k[:3]==key for k in failures),
                          above_transport_fit_range=fine['peak_temperature_k']>3000,qualified=False))
    return dict(status='DRAG_THERMAL_NUMERICAL_PASS' if not failures and all(c['passed'] for c in comparisons) else 'DRAG_THERMAL_NUMERICAL_LIMIT',
                rows=len(rows),cases=cases,comparisons=comparisons,balance_failures=failures,
                refinement_passes=sum(c['passed'] for c in comparisons),refinement_comparisons=len(comparisons),
                qualified=False,app_integration_allowed=False)


def audit():
    receipt=json.loads((OUT/'thermal-run.json').read_text())
    if receipt['status']!='RUN_COMPLETE' or not receipt['baseline_byte_identical']:
        raise ValueError('Require the unchanged legacy thermal campaign.')
    for name,digest in receipt['sha256'].items():
        if hashlib.sha256((ROOT/name).read_bytes()).hexdigest()!=digest:
            raise ValueError('Executed dependency changed: '+name)
    result=analyse(load(OUT/'drag-thermal.csv'))
    result['sha256']={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in
                      (Path(__file__),OUT/'thermal-run.json',OUT/'drag-thermal.csv')}
    (OUT/'thermal-evidence.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k not in ('cases','comparisons','sha256')},indent=2))


if __name__=='__main__':
    audit()

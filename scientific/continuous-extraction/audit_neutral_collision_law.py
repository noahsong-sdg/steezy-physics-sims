"""Independent angular and collision-integral checks of conditional VSS data."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
from scipy.integrate import quad

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-neutral-collision-law-20261130'
HEADER = 'temperature_k,alpha,momentum_weight,viscosity_weight,sigma_m2,rate_m3_s,viscosity_pa_s'.split(',')
EXPECTED = set(itertools.product((100.,500.,1000.,3000.),(1.,1.5,2.)))

def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Collision schema mismatch.')
        rows={}
        for item in reader:
            row={k:float(item[k]) for k in HEADER}
            key=(row['temperature_k'],row['alpha'])
            if key not in EXPECTED or key in rows or not all(math.isfinite(v) for v in row.values()):
                raise ValueError('Invalid, duplicate, or undeclared collision row.')
            rows[key]=row
        if set(rows)!=EXPECTED:
            raise ValueError('Incomplete collision campaign.')
        return rows

def audit():
    rows=load(OUT/'results.csv')
    errors={'viscosity':0.,'angular':0.,'momentum_ratio':0.}
    comparisons=[]
    for (t,alpha),row in rows.items():
        def cosine(u): return 2*u**(1/alpha)-1
        a1=quad(lambda u:1-cosine(u),0,1,epsabs=1e-12,epsrel=1e-12)[0]
        a2=quad(lambda u:1-cosine(u)**2,0,1,epsabs=1e-12,epsrel=1e-12)[0]
        # At the reported relative speed, E=kT. Integrate the remaining energy power independently.
        integral=quad(lambda y:y**3*row['sigma_m2']*a2*y**(-.363)*math.exp(-y),
                      0,math.inf,epsabs=1e-30,epsrel=1e-12)[0]
        viscosity=1.25*math.sqrt(7*1.66053906660e-27*math.pi*1.380649e-23*t)/integral
        assert abs(row['viscosity_pa_s']/(3.14e-8*t**.863)-1)<1e-12
        errors['viscosity']=max(errors['viscosity'],abs(viscosity/(3.14e-8*t**.863)-1))
        errors['angular']=max(errors['angular'],abs(row['momentum_weight']/a1-1),abs(row['viscosity_weight']/a2-1))
        ratio=row['sigma_m2']*a1/rows[(t,1.)]['sigma_m2']
        target={1.:1.,1.5:7/9,2.:2/3}[alpha]
        errors['momentum_ratio']=max(errors['momentum_ratio'],abs(ratio/target-1))
        speed=math.sqrt(4*1.380649e-23*t/(7*1.66053906660e-27))
        assert abs(row['rate_m3_s']/(row['sigma_m2']*speed)-1)<1e-12
        comparisons.append({'temperature_k':t,'alpha':alpha,'reconstructed_viscosity':viscosity,'momentum_transfer_ratio':ratio})
    assert all(value<1e-8 for value in errors.values()),errors
    # Persisted stale, missing, duplicate, and nonfinite controls.
    import tempfile
    lines=(OUT/'results.csv').read_text().splitlines()
    bad=lines[1].split(',');bad[2]='nan'
    variants=[['old_schema',*lines[1:]],lines[:-1],lines+[lines[1]],[lines[0],','.join(bad),*lines[2:]]]
    with tempfile.TemporaryDirectory() as directory:
        for i,variant in enumerate(variants):
            path=Path(directory)/f'{i}.csv';path.write_text('\n'.join(variant)+'\n')
            try: load(path)
            except ValueError: pass
            else: raise AssertionError('Invalid persisted campaign accepted.')
    files=[Path(__file__),ROOT/'scientific/continuous-extraction/neutral_collision_law.rs',
           ROOT/'docs/requirements/studies/S-01-NEUTRAL-COLLISION-LAW.md',OUT/'results.csv']
    result={'status':'CONDITIONAL_MODEL_ONLY','maximum_relative_errors':errors,'comparisons':comparisons,
            'rejected_persisted_controls':4,'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
    (OUT/'evidence.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({'status':result['status'],'maximum_relative_errors':errors}))

if __name__=='__main__': audit()

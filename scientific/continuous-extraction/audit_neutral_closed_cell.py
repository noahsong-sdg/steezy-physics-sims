"""Independent collision-count and equilibrium-moment checks."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
import numpy as np
from scipy.integrate import quad

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-neutral-closed-cell-20261130'
HEADER='particles,alpha,key,time,attempts,accepted,energy_error,momentum_error,mean_x,mean_y,mean_z,second_x,second_y,second_z,speed_fourth'.split(',')
EXPECTED=set(itertools.product((128.,512.),(1.,1.5,2.),range(1,17),(0.,5.)))

def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER: raise ValueError('Closed-cell schema mismatch.')
        rows={}
        for item in reader:
            row={k:float(item[k]) for k in HEADER};key=tuple(row[k] for k in HEADER[:4])
            if key not in EXPECTED or key in rows or not all(math.isfinite(v) for v in row.values()):
                raise ValueError('Invalid, duplicate, or undeclared closed-cell row.')
            if any(row[k]<0 or row[k]!=int(row[k]) for k in ('attempts','accepted')):
                raise ValueError('Invalid collision count.')
            rows[key]=row
        if set(rows)!=EXPECTED: raise ValueError('Incomplete closed-cell campaign.')
        return rows

def budget(values,target):
    values=np.asarray(values)
    error=abs(float(values.mean())-target)
    se=float(values.std(ddof=1)/math.sqrt(len(values)))
    limit=6*se+.002*max(1.,abs(target))
    assert error<=limit,(error,limit,target)
    return {'mean':float(values.mean()),'expected':target,'standard_error':se,'absolute_error':error,'budget':limit}

def audit():
    rows=load(OUT/'results.csv');groups=[]
    max_energy=max(r['energy_error'] for r in rows.values())
    max_momentum=max(r['momentum_error'] for r in rows.values())
    assert max_energy<1e-11 and max_momentum<1e-11
    for key,row in rows.items():
        assert row['accepted']<=row['attempts']
        assert row['energy_error']>=0 and row['momentum_error']>=0
        if key[3]==0:
            assert row['accepted']==row['attempts']==0
        else:
            initial=rows[(*key[:3],0.)]
            e0=sum(initial[k] for k in ('second_x','second_y','second_z'))
            e1=sum(row[k] for k in ('second_x','second_y','second_z'))
            assert abs(e1/e0-1)<1e-11
            assert max(abs(row[k]-initial[k]) for k in ('mean_x','mean_y','mean_z'))<1e-11
    for n,alpha in itertools.product((128,512),(1.,1.5,2.)):
        a2=4*alpha/((alpha+1)*(alpha+2))
        scale=(2/3)/a2
        mean_rate=quad(lambda g:g**.274*scale*g*g*math.exp(-g*g/4)/(2*math.sqrt(math.pi)),
                       0,math.inf,epsabs=1e-12,epsrel=1e-12)[0]
        expected=(n-1)*5*mean_rate/2
        final=[rows[(n,alpha,key,5.)] for key in range(1,17)]
        count=budget([r['accepted'] for r in final],expected)
        moment_checks=[]
        for t in (0.,5.):
            sample=[rows[(n,alpha,key,t)] for key in range(1,17)]
            result={k:budget([r[k] for r in sample],target) for k,target in zip(HEADER[8:],(0.,0.,0.,1.,1.,1.,15.))}
            moment_checks.append({'time':t,'moments':result})
        groups.append({'particles':n,'alpha':alpha,'mean_rate':mean_rate,'collision_count':count,'equilibrium_moments':moment_checks})
    lines=(OUT/'results.csv').read_text().splitlines();bad=lines[1].split(',');bad[8]='nan'
    variants=[['old_schema',*lines[1:]],lines[:-1],lines+[lines[1]],[lines[0],','.join(bad),*lines[2:]]]
    with tempfile.TemporaryDirectory() as directory:
        for i,variant in enumerate(variants):
            p=Path(directory)/f'{i}.csv';p.write_text('\n'.join(variant)+'\n')
            try: load(p)
            except ValueError: pass
            else: raise AssertionError('Invalid persisted closed-cell data accepted.')
    files=[Path(__file__),ROOT/'scientific/continuous-extraction/neutral_closed_cell.rs',ROOT/'scientific/continuous-extraction/neutral_collision_law.rs',
           ROOT/'scientific/rust-particles/src/random.rs',ROOT/'docs/requirements/studies/S-01-NEUTRAL-CLOSED-CELL.md',OUT/'results.csv']
    evidence={'status':'HOMOGENEOUS_NUMERICAL_ONLY','rows':len(rows),'histories':96,'max_energy_error':max_energy,'max_momentum_error':max_momentum,
              'groups':groups,'rejected_persisted_controls':4,'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k not in ('groups','sha256')}))

if __name__=='__main__': audit()

"""Independent geometric and conservation checks of elastic pair data."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-neutral-elastic-pair-20261130'
HEADER='case_id,alpha,u,w,v1x,v1y,v1z,v2x,v2y,v2z,out1x,out1y,out1z,out2x,out2y,out2z'.split(',')
EXPECTED=set(itertools.product(range(6),(1.,1.5,2.),(0.,.5,1.),(0.,.25,.5,.75)))
PAIRS=[([0.,0.,0.],[0.,0.,0.]),([10.,-20.,30.],[10.,-20.,30.]),
       ([100.,0.,0.],[-100.,0.,0.]),([0.,100.,0.],[0.,-100.,0.]),
       ([100.,-20.,30.],[-40.,50.,-60.]),([100.,1e-12,0.],[0.,0.,0.])]

def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER: raise ValueError('Elastic pair schema mismatch.')
        rows={}
        for item in reader:
            row=np.array([float(item[k]) for k in HEADER])
            key=tuple(row[:4])
            if key not in EXPECTED or key in rows or not np.isfinite(row).all():
                raise ValueError('Invalid, duplicate, or undeclared elastic pair row.')
            if not np.array_equal(row[4:10],np.array(PAIRS[int(key[0])]).flatten()):
                raise ValueError('Incident pair differs from the declared campaign.')
            rows[key]=row
        if set(rows)!=EXPECTED: raise ValueError('Incomplete elastic pair campaign.')
        return rows

def audit():
    rows=load(OUT/'results.csv')
    maxima=dict.fromkeys(('momentum','energy','relative_speed','angle','transverse_mean'),0.)
    for key,row in rows.items():
        _,alpha,u,w=key
        a,b,x,y=row[4:7],row[7:10],row[10:13],row[13:16]
        initial=a-b;final=x-y;speed=np.linalg.norm(initial)
        maxima['momentum']=max(maxima['momentum'],np.linalg.norm(x+y-a-b)/max(1.,np.linalg.norm(a)+np.linalg.norm(b)))
        before=np.dot(a,a)+np.dot(b,b);after=np.dot(x,x)+np.dot(y,y)
        maxima['energy']=max(maxima['energy'],abs(after-before)/max(1.,before))
        maxima['relative_speed']=max(maxima['relative_speed'],abs(np.linalg.norm(final)-speed)/max(1.,speed))
        if speed==0:
            assert np.array_equal(x,a) and np.array_equal(y,b)
        else:
            maxima['angle']=max(maxima['angle'],abs(np.dot(initial,final)/speed**2-(2*u**(1/alpha)-1)))
    for case,alpha in itertools.product(range(2,6),(1.,1.5,2.)):
        vectors=[rows[(case,alpha,.5,w)][10:13]-rows[(case,alpha,.5,w)][13:16] for w in (0.,.25,.5,.75)]
        initial=np.subtract(*PAIRS[case]);speed=np.linalg.norm(initial);d=initial/speed
        mean=np.mean(vectors,axis=0)
        maxima['transverse_mean']=max(maxima['transverse_mean'],np.linalg.norm(mean-np.dot(mean,d)*d)/speed)
    assert all(v<1e-12 for v in maxima.values()),maxima
    lines=(OUT/'results.csv').read_text().splitlines();bad=lines[1].split(',');bad[10]='nan'
    variants=[['old_schema',*lines[1:]],lines[:-1],lines+[lines[1]],[lines[0],','.join(bad),*lines[2:]]]
    with tempfile.TemporaryDirectory() as directory:
        for i,variant in enumerate(variants):
            p=Path(directory)/f'{i}.csv';p.write_text('\n'.join(variant)+'\n')
            try: load(p)
            except ValueError: pass
            else: raise AssertionError('Invalid persisted pair data accepted.')
    paths=[Path(__file__),ROOT/'scientific/continuous-extraction/neutral_collision_law.rs',
           ROOT/'scientific/continuous-extraction/neutral_elastic_pair.rs',
           ROOT/'docs/requirements/studies/S-01-NEUTRAL-ELASTIC-PAIR.md',OUT/'results.csv']
    evidence={'status':'CONDITIONAL_ELASTIC_PAIR_ONLY','rows':len(rows),'maximum_residuals':maxima,
              'rejected_persisted_controls':4,'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps(evidence))

if __name__=='__main__': audit()

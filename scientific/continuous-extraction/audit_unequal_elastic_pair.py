"""Independent unequal-mass momentum, energy, geometry and recoil audit."""
import csv
import hashlib
import itertools
import json
from pathlib import Path
import tempfile
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-unequal-elastic-pair-20261130'
HEADER='mass_id,case_id,alpha,u,w,m1_u,m2_u,v1x,v1y,v1z,v2x,v2y,v2z,out1x,out1y,out1z,out2x,out2y,out2z'.split(',')
EXPECTED=set(itertools.product(range(5),range(6),(1.,1.5,2.),(0.,.5,1.),(0.,.25,.5,.75)))
ME=9.1093837139e-31/1.66053906892e-27
MASSES=[(1.,1.),(6.,7.),(7.,6.),(ME,7.),(7.,ME)]
PAIRS=[([0.,0.,0.],[0.,0.,0.]),([10.,-20.,30.],[10.,-20.,30.]),([100.,0.,0.],[-100.,0.,0.]),
       ([0.,100.,0.],[0.,-100.,0.]),([100.,-20.,30.],[-40.,50.,-60.]),([1e6,2e5,-3e5],[100.,-200.,300.])]
def load(path):
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:raise ValueError('Stale unequal-mass schema.')
        for item in reader:
            row=np.array([float(item[k]) for k in HEADER]);key=tuple(row[:5])
            if key not in EXPECTED or key in rows or not np.isfinite(row).all():raise ValueError('Invalid unequal-mass case.')
            if not np.array_equal(row[5:7],MASSES[int(key[0])]) or not np.array_equal(row[7:13],np.array(PAIRS[int(key[1])]).flatten()):
                raise ValueError('Changed incident masses or velocities.')
            rows[key]=row
    if set(rows)!=EXPECTED:raise ValueError('Incomplete unequal-mass campaign.')
    return rows

def audit():
    rows=load(OUT/'results.csv');maxima=dict.fromkeys(('momentum','energy','relative_speed','angle','reconstruction'),0.)
    for key,row in rows.items():
        _,_,alpha,u,w=key;m1,m2=row[5:7];a,b,x,y=[v.astype(np.longdouble) for v in (row[7:10],row[10:13],row[13:16],row[16:19])]
        norm=lambda v:np.sqrt(np.dot(v,v))
        g=a-b;gp=x-y;speed=norm(g)
        scale=m1*norm(a)+m2*norm(b)
        momentum=norm(m1*(x-a)+m2*(y-b))
        energy_before=m1*np.dot(a,a)+m2*np.dot(b,b)
        energy_after=m1*np.dot(x,x)+m2*np.dot(y,y)
        if energy_before==0:
            if not np.array_equal(x,a) or not np.array_equal(y,b):raise AssertionError('Zero-energy pair changed.')
        else:
            maxima['momentum']=max(maxima['momentum'],float(momentum/scale))
            maxima['energy']=max(maxima['energy'],float(abs(energy_after/energy_before-1)))
        if speed==0:
            if not np.array_equal(x,a) or not np.array_equal(y,b):raise AssertionError('Common velocity pair changed.')
            continue
        maxima['relative_speed']=max(maxima['relative_speed'],float(abs(norm(gp)/speed-1)))
        cosine=2*np.longdouble(u)**(1/np.longdouble(alpha))-1
        maxima['angle']=max(maxima['angle'],float(abs(np.dot(g,gp)/(speed*speed)-cosine)))
        center=(m1*a+m2*b)/(np.longdouble(m1)+m2)
        first=center+m2/(np.longdouble(m1)+m2)*gp
        second=center-m1/(np.longdouble(m1)+m2)*gp
        maxima['reconstruction']=max(maxima['reconstruction'],float(max(norm(first-x),norm(second-y))/(norm(a)+norm(b))))
    failures=[name for name,value in maxima.items() if value>=1e-11]
    lines=(OUT/'results.csv').read_text().splitlines();nan=lines.copy();parts=nan[1].split(',');parts[13]='nan';nan[1]=','.join(parts)
    changed=lines.copy();parts=changed[1].split(',');parts[5]='2';changed[1]=','.join(parts)
    undeclared=lines.copy();parts=undeclared[1].split(',');parts[0]='5';undeclared[1]=','.join(parts)
    rejected=0
    with tempfile.TemporaryDirectory() as directory:
        for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],nan,changed,undeclared):
            path=Path(directory)/'invalid.csv';path.write_text('\n'.join(variant)+'\n')
            try:load(path)
            except ValueError:rejected+=1
            else:raise AssertionError('Invalid persisted unequal-mass data accepted.')
    paths=[Path(__file__),ROOT/'scientific/continuous-extraction/unequal_elastic_pair.rs',ROOT/'scientific/continuous-extraction/neutral_collision_law.rs',
           ROOT/'docs/requirements/studies/S-01-UNEQUAL-ELASTIC-PAIR.md',OUT/'results.csv']
    ratio=ME/7
    evidence={'status':'PASS' if not failures else 'FAIL','rows':len(rows),'maximum_residuals':maxima,'failed_checks':failures,
              'electron_lithium_maximum_stationary_energy_fraction':4*ratio/(1+ratio)**2,
              'rejected_persisted_controls':rejected,'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},
              'scope':'Conditional elastic kinematics only. No admitted differential cross section, rate or discharge closure.'}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n');print(json.dumps(evidence))
    if failures:raise SystemExit('Unequal-mass criteria failed; preserve evidence.')
if __name__=='__main__':audit()

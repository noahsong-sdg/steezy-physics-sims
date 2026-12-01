"""Independent local ballistic quadrature and weighted spatial moment checks."""
import hashlib
import itertools
import json
import math
from pathlib import Path
import re
import numpy as np
from scipy.integrate import quad
from scipy.special import erf
from audit_ballistic_wall import reference as global_reference
from audit_sparta_cylinder import screen
from benchmark_sparta_local import ROOT, OUT, SETTINGS, ETAS
from benchmark_sparta_collisional import MASS, K, TEMP, RADIUS, LENGTH, rate

TIMES=(0.,.25,.5,.75,1.)
EXPECTED=set(itertools.product(range(4),ETAS,range(1,5)))
HEADER=['Step','Np']+[f'c_local[{i}]' for i in range(1,16)]

def overlap(b,d):
    if b==0 or d>=1+b: return 0.
    if d<=1-b: return b*b
    # The exact intersection arguments lie in [-1,1]; clamp only roundoff.
    x=max(-1.,min(1.,(d*d+1-b*b)/(2*d)))
    y=max(-1.,min(1.,(d*d+b*b-1)/(2*d*b)))
    radicand=(-d+1+b)*(d+1-b)*(d-1+b)*(d+1+b)
    return (math.acos(x)+b*b*math.acos(y)-.5*math.sqrt(max(0.,radicand)))/math.pi

def cumulative(q,b,ell=LENGTH/RADIUS):
    if q==0: return np.array([b*b,.5*b*b,b*b])
    if b==0: return np.zeros(3)
    limit=(1+b)/q
    points=sorted(set(x for x in ((1-b)/q,1.,2.,4.,8.,12.) if 0<x<limit))
    moments=[quad(lambda u:u**p*math.exp(-u*u/2)*overlap(b,q*u),0,limit,
                  points=points,epsabs=1e-12,epsrel=1e-12)[0] for p in (1,3)]
    a=ell/q;correction=math.sqrt(2/math.pi)/a*(-math.expm1(-a*a/2))
    sz=erf(a/math.sqrt(2))-correction;mz=erf(a/math.sqrt(2))-2*correction
    return np.array([moments[0]*sz,moments[0]*mz/2,moments[1]*sz/2])

def analytic(q):
    values=[cumulative(q,b/4) for b in range(5)]
    return np.array([values[b+1]-values[b] for b in range(4)])

def parse(text,n,steps,nz,nr,number,eta):
    lines=text.splitlines();starts=[i for i,line in enumerate(lines) if line.split()==HEADER]
    if len(starts)!=1: raise ValueError('Missing or duplicate local statistics header.')
    rows=[]
    for i,q in enumerate(TIMES):
        index=starts[0]+1+i
        if index>=len(lines) or len(lines[index].split())!=17: raise ValueError('Missing local time row.')
        v=np.array([float(x) for x in lines[index].split()])
        if not np.isfinite(v).all() or (v<0).any(): raise ValueError('Invalid local statistic.')
        if v[0]!=q*steps or v[1]!=int(v[1]): raise ValueError('Stale time or invalid count.')
        if i==0 and v[1]!=n: raise ValueError('Initial computational count mismatch.')
        moments=v[2:14].reshape((4,3)).copy()
        moments[:,0]/=number;moments[:,1:]/=number*K*TEMP
        if i==0 and np.max(np.abs(moments[:,0]-np.diff(np.arange(5)**2)/16))>1e-12:
            raise ValueError('Initial annular physical inventory mismatch.')
        empty,low,axis=v[14:17]
        if not 0<=empty<=low<=nz*nr or axis>v[1] or any(x!=int(x) for x in (empty,low,axis)):
            raise ValueError('Invalid occupancy statistics.')
        rows.append({'moments':moments,'empty_fraction':empty/(nz*nr),
                     'below_two_fraction':low/(nz*nr),'axis_mean_particles':axis/nz,'computational_count':int(v[1])})
    if starts[0]+6>=len(lines) or not lines[starts[0]+6].startswith('Loop time of '):
        raise ValueError('Unexpected additional local statistics row.')
    counts=[]
    for field in ('attempts','occurs'):
        found=re.findall(r'Collide '+field+r'\s*=\s*(\d+)',text)
        if len(found)!=1: raise ValueError('Invalid local collision summary.')
        counts.append(int(found[0]))
    if not 0<=counts[1]<=counts[0] or (eta==0 and counts!=[0,0]) or (eta>0 and counts[1]==0):
        raise ValueError('Invalid local collision counts.')
    if lines.count('Axisymm bad moves = 0')!=1: raise ValueError('Axisymmetric movement errors.')
    return rows

def load(manifest):
    runs={};sigma=math.sqrt(K*TEMP/MASS)
    for item in manifest['runs']:
        key=tuple(item[k] for k in ('setting','eta','key'))
        if key not in EXPECTED or key in runs or item['returncode']!=0: raise ValueError('Invalid local manifest run.')
        setting,eta,seed=key;n,steps,nz,nr=SETTINGS[setting]
        if tuple(item[k] for k in ('particles','steps','axial_cells','radial_cells'))!=(n,steps,nz,nr):
            raise ValueError('Stale local resolution.')
        number=(eta if eta else 1.)*sigma/(rate(sigma,1.)*RADIUS)*math.pi*RADIUS**2*LENGTH
        if not math.isfinite(item['initial_physical_number']) or abs(item['initial_physical_number']/number-1)>1e-12:
            raise ValueError('Invalid local normalization.')
        directory=ROOT/item['directory']
        if directory!=OUT/f's{setting}-e{eta}-k{seed}': raise ValueError('Unexpected local directory.')
        runs[key]=parse((directory/'screen.log').read_text(),n,steps,nz,nr,number,eta)
    if set(runs)!=EXPECTED: raise ValueError('Incomplete local campaign.')
    return runs

def audit():
    manifest=json.loads((OUT/'run-manifest.json').read_text())
    previous=ROOT/'output/graduate-sparta-weighting-20261130/run-manifest.json'
    identity=json.loads(previous.read_text())
    for field in ('source_revision','executable_sha256'):
        if manifest[field]!=identity[field]: raise ValueError('Native identity changed.')
    runs=load(manifest);refs={q:analytic(q) for q in TIMES}
    max_sum_error=0.
    for q,values in refs.items():
        s,e=global_reference(q,LENGTH/RADIUS)
        total=values.sum(axis=0)
        max_sum_error=max(max_sum_error,abs(total[0]-s),abs(total[1]+total[2]-e))
        assert (values>=-1e-12).all()
    assert max_sum_error<1e-10
    assert overlap(0.,0.)==0 and overlap(.5,0.)==.25 and overlap(.5,1.5)==0
    assert abs(overlap(1.,1.)-(2/3-math.sqrt(3)/(2*math.pi)))<1e-14
    analytic_checks=[];refinements=[]
    for setting,ti,b in itertools.product(range(4),range(5),range(4)):
        checks={field:screen([runs[(setting,0.,k)][ti]['moments'][b,j] for k in range(1,5)],refs[TIMES[ti]][b,j])
                for j,field in enumerate(('inventory','axial_energy','transverse_energy'))}
        analytic_checks.append({'setting':setting,'q':TIMES[ti],'annulus':b,'checks':checks})
    for (coarse,fine),eta,ti,b in itertools.product(((0,1),(1,2),(2,3)),ETAS,range(5),range(4)):
        checks={field:screen([runs[(fine,eta,k)][ti]['moments'][b,j]-runs[(coarse,eta,k)][ti]['moments'][b,j]
                             for k in range(1,5)],0.) for j,field in enumerate(('inventory','axial_energy','transverse_energy'))}
        refinements.append({'coarse':coarse,'fine':fine,'eta':eta,'q':TIMES[ti],'annulus':b,'checks':checks})
    item=manifest['runs'][0];text=(ROOT/item['directory']/'screen.log').read_text();lines=text.splitlines()
    start=next(i for i,line in enumerate(lines) if line.split()==HEADER)
    stale=lines.copy();stale[start+2]=stale[start+1]
    nonfinite=lines.copy();parts=nonfinite[start+2].split();parts[3]='nan';nonfinite[start+2]=' '.join(parts)
    variants=[text.replace('c_local[1]','old_inventory'), '\n'.join(lines[:start+5]),
              '\n'.join(stale),'\n'.join(nonfinite),
              '\n'.join(lines[:start+6]+[lines[start+5]]+lines[start+6:]),'\n'.join(lines[:start+6])]
    for bad in variants:
        try: parse(bad,item['particles'],item['steps'],item['axial_cells'],item['radial_cells'],item['initial_physical_number'],item['eta'])
        except ValueError: pass
        else: raise AssertionError('Malformed local log accepted.')
    for mode in range(4):
        bad=json.loads(json.dumps(manifest))
        if mode==0: bad['runs'].pop()
        if mode==1: bad['runs'].append(bad['runs'][0])
        if mode==2: bad['runs'][0]['steps']=1
        if mode==3: bad['runs'][0]['initial_physical_number']=float('nan')
        try: load(bad)
        except ValueError: pass
        else: raise AssertionError('Malformed local manifest accepted.')
    occupancy=[]
    for eta,ti in itertools.product(ETAS,range(5)):
        occupancy.append({'eta':eta,'q':TIMES[ti],'setting':3,
            **{f:float(np.mean([runs[(3,eta,k)][ti][f] for k in range(1,5)]))
               for f in ('empty_fraction','below_two_fraction','axis_mean_particles','computational_count')}})
    groups=analytic_checks+refinements
    failures=[g for g in groups if not all(c['pass'] for c in g['checks'].values())]
    paths=[p for p in OUT.rglob('*') if p.is_file() and p.name!='evidence.json']
    paths.extend([Path(__file__),ROOT/'scientific/continuous-extraction/benchmark_sparta_local.py',
                  ROOT/'docs/requirements/studies/S-01-SPARTA-LOCAL.md',previous,
                  ROOT/'scientific/continuous-extraction/audit_ballistic_wall.py',
                  ROOT/'scientific/continuous-extraction/audit_sparta_cylinder.py',
                  ROOT/'scientific/continuous-extraction/benchmark_sparta_weighting.py',
                  ROOT/'scientific/continuous-extraction/benchmark_sparta_collisional.py'])
    evidence={'status':'LOCAL_MOMENT_PASS' if not failures else 'LOCAL_MOMENT_FAIL','runs':len(runs),
              'analytic_sum_max_error':max_sum_error,'analytic_checks':analytic_checks,'refinements':refinements,
              'final_setting_occupancy':occupancy,'rejected_log_controls':6,'rejected_manifest_controls':4,
              'scope':'Raw directional energy moments and annular inventory. Not full velocity-distribution or full-density qualification.',
              'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({'status':evidence['status'],'runs':len(runs),'failures':failures,'occupancy':occupancy}))
    if failures: raise SystemExit('Local moment screen failed; preserve the declared criteria.')

if __name__=='__main__': audit()

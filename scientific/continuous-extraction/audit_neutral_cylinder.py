"""Conservation, independent ballistic, and paired refinement screens."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
import numpy as np
from audit_ballistic_wall import reference
from scipy.special import gamma

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-neutral-cylinder-20261130'
HEADER='setting,particles,steps,nr,nt,nz,eta,alpha,key,remaining,captured,initial_energy,gas_energy,wall_energy,attempts,accepted'.split(',')
SETTINGS=((4096,20,2,8,8),(4096,40,2,8,8),(4096,40,4,16,16),(16384,40,4,16,16))
EXPECTED=set(itertools.product(range(4),(0.,.1,1.),(1.,1.5,2.),range(1,5)))

def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER: raise ValueError('Cylinder schema mismatch.')
        rows={}
        for item in reader:
            row={k:float(item[k]) for k in HEADER};key=tuple(row[k] for k in ('setting','eta','alpha','key'))
            if key not in EXPECTED or key in rows or not all(math.isfinite(v) for v in row.values()):
                raise ValueError('Invalid, duplicate, or undeclared cylinder row.')
            if tuple(row[k] for k in HEADER[1:6])!=SETTINGS[int(key[0])]:
                raise ValueError('Cylinder resolution differs from the protocol.')
            for k in ('remaining','captured','attempts','accepted'):
                if row[k]<0 or row[k]!=int(row[k]): raise ValueError('Invalid cylinder count.')
            rows[key]=row
        if set(rows)!=EXPECTED: raise ValueError('Incomplete cylinder campaign.')
        return rows

def screen(values,target=0.):
    target=float(target)
    values=np.asarray(values);mean=float(values.mean());se=float(values.std(ddof=1)/math.sqrt(len(values)))
    error=abs(mean-target);limit=6*se+.01
    return {'mean':mean,'target':target,'standard_error':se,'error':error,'budget':limit,'pass':error<=limit}

def audit():
    rows=load(OUT/'results.csv');max_energy=0.
    for (setting,eta,alpha,key),r in rows.items():
        assert r['remaining']+r['captured']==r['particles']
        assert r['accepted']<=r['attempts']
        assert min(r[k] for k in ('initial_energy','gas_energy','wall_energy'))>=0
        ee=abs((r['gas_energy']+r['wall_energy'])/r['initial_energy']-1)
        max_energy=max(max_energy,ee);assert ee<1e-11
        if eta==0: assert r['attempts']==r['accepted']==0
    ballistic=[];s,e=reference(1.,20/3)
    for setting,alpha in itertools.product(range(4),(1.,1.5,2.)):
        group=[rows[(setting,0.,alpha,k)] for k in range(1,5)]
        ballistic.append({'setting':setting,'alpha':alpha,
            'survival':screen([r['remaining']/r['particles'] for r in group],s),
            'energy':screen([r['gas_energy']/r['particles'] for r in group],e)})
    refinements=[]
    for coarse,fine in ((0,1),(1,2),(2,3)):
        for eta,alpha in itertools.product((0.,.1,1.),(1.,1.5,2.)):
            checks={}
            for field in ('remaining','gas_energy'):
                differences=[rows[(fine,eta,alpha,k)][field]/rows[(fine,eta,alpha,k)]['particles']-
                             rows[(coarse,eta,alpha,k)][field]/rows[(coarse,eta,alpha,k)]['particles'] for k in range(1,5)]
                checks[field]=screen(differences)
            refinements.append({'coarse':coarse,'fine':fine,'eta':eta,'alpha':alpha,'checks':checks})
    final=[]
    for eta,alpha in itertools.product((0.,.1,1.),(1.,1.5,2.)):
        group=[rows[(3,eta,alpha,k)] for k in range(1,5)]
        final.append({'eta':eta,'alpha':alpha,'survival':screen([r['remaining']/r['particles'] for r in group],s),
                      'energy':screen([r['gas_energy']/r['particles'] for r in group],e),
                      'mean_collisions':float(np.mean([r['accepted'] for r in group]))})
    lines=(OUT/'results.csv').read_text().splitlines();bad=lines[1].split(',');bad[12]='nan'
    variants=[['old_schema',*lines[1:]],lines[:-1],lines+[lines[1]],[lines[0],','.join(bad),*lines[2:]]]
    with tempfile.TemporaryDirectory() as directory:
        for i,variant in enumerate(variants):
            p=Path(directory)/f'{i}.csv';p.write_text('\n'.join(variant)+'\n')
            try: load(p)
            except ValueError: pass
            else: raise AssertionError('Invalid persisted cylinder data accepted.')
    passed=all(r[k]['pass'] for r in ballistic for k in ('survival','energy')) and all(c['pass'] for r in refinements for c in r['checks'].values())
    files=[Path(__file__),ROOT/'scientific/continuous-extraction/neutral_cylinder.rs',ROOT/'scientific/continuous-extraction/neutral_closed_cell.rs',
           ROOT/'scientific/continuous-extraction/neutral_collision_law.rs',ROOT/'scientific/continuous-extraction/audit_ballistic_wall.py',
           ROOT/'scientific/rust-particles/src/contact.rs',ROOT/'scientific/rust-particles/src/contact_poly.rs',ROOT/'scientific/rust-particles/src/random.rs',
           ROOT/'docs/requirements/studies/S-01-NEUTRAL-CYLINDER.md',OUT/'results.csv']
    mass=7*1.66053906660e-27;k=1.380649e-23;t=500.
    sigma_ref=(15/8)*math.sqrt(mass*math.pi*k*t)/(3.14e-8*t**.863*gamma(4.5-.863))
    operating_eta=10*.12*sigma_ref*(.25)**(-.363)/(k*t)
    evidence={'conditional_10pa_500k_eta':float(operating_eta),'status':'PILOT_PASS' if passed else 'PILOT_FAIL','rows':len(rows),'max_energy_error':max_energy,
              'ballistic':ballistic,'refinements':refinements,'final_diagnostics':final,'rejected_persisted_controls':4,
              'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k not in ('ballistic','refinements','final_diagnostics','sha256')}))
    if not passed: raise SystemExit('Cylinder pilot failed its declared comparison budget.')

if __name__=='__main__': audit()

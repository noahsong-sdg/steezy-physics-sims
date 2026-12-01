"""Check weighted physical observables against analytic and unweighted references."""
import hashlib
import itertools
import json
import math
import re
from pathlib import Path
import numpy as np
from audit_ballistic_wall import reference
from audit_sparta_cylinder import screen
from audit_sparta_collisional import load as load_unweighted
from benchmark_sparta_weighting import ROOT, OUT, SETTINGS, CASES
from benchmark_sparta_collisional import MASS, K, TEMP, RADIUS, LENGTH, rate

EXPECTED=set((s,e,a,k) for s,(e,a),k in itertools.product(range(4),CASES,range(1,5)))

def parse(text,n,steps,initial_number,eta):
    lines=text.splitlines()
    headers=[i for i,line in enumerate(lines) if line.split()==['Step','Np','c_inventory[1]','c_inventory[2]']]
    if len(headers)!=1: raise ValueError('Missing or duplicate weighted statistics header.')
    values=[]
    for line in lines[headers[0]+1:headers[0]+3]:
        parts=line.split()
        if len(parts)!=4: raise ValueError('Invalid weighted statistic row.')
        row=[float(x) for x in parts]
        if not all(math.isfinite(x) for x in row) or any(x<0 for x in row):
            raise ValueError('Nonfinite or negative weighted statistics.')
        if row[1]!=int(row[1]): raise ValueError('Invalid computational count.')
        values.append(row)
    if len(values)!=2 or values[0][:2]!=[0,n] or values[1][0]!=steps:
        raise ValueError('Stale or incomplete weighted statistics.')
    if abs(values[0][2]/initial_number-1)>1e-12:
        raise ValueError('Initial physical inventory is incorrect.')
    counts=[]
    for field in ('attempts','occurs'):
        matches=re.findall(r'Collide '+field+r'\s*=\s*(\d+)',text)
        if len(matches)!=1: raise ValueError('Invalid collision summary.')
        counts.append(int(matches[0]))
    if not 0<=counts[1]<=counts[0] or (eta==0 and counts!=[0,0]) or (eta>0 and counts[1]==0):
        raise ValueError('Collision counts violate the declared case.')
    if lines.count('Axisymm bad moves = 0')!=1: raise ValueError('Invalid axisymmetric movement summary.')
    return {'survival':values[1][2]/initial_number,'energy':values[1][3]/(initial_number*K*TEMP),
            'initial_energy':values[0][3]/(initial_number*K*TEMP),'final_computational_count':values[1][1]}

def load(manifest):
    rows={};sigma=math.sqrt(K*TEMP/MASS)
    for item in manifest['runs']:
        key=tuple(item[k] for k in ('setting','eta','alpha','key'))
        if key not in EXPECTED or key in rows or item['returncode']!=0:
            raise ValueError('Invalid or duplicate weighted run.')
        setting,eta,alpha,seed=key;n,steps,nz,nr=SETTINGS[setting]
        if tuple(item[k] for k in ('particles','steps','axial_cells','radial_cells'))!=(n,steps,nz,nr):
            raise ValueError('Stale weighted resolution.')
        density=(eta if eta else 1.)*sigma/(rate(sigma,1.)*RADIUS)
        number=density*math.pi*RADIUS**2*LENGTH
        for field,target in (('initial_density_m3',density),('initial_physical_number',number),
                             ('fnum',density*2*math.pi*RADIUS*LENGTH/n)):
            if not math.isfinite(item[field]) or abs(item[field]/target-1)>1e-12:
                raise ValueError('Invalid weighting normalization.')
        directory=ROOT/item['directory']
        if directory!=OUT/f's{setting}-e{eta}-a{alpha}-k{seed}': raise ValueError('Stale weighted directory.')
        rows[key]=parse((directory/'screen.log').read_text(),n,steps,number,eta)
    if set(rows)!=EXPECTED: raise ValueError('Incomplete weighted campaign.')
    return rows

def pooled(a,b):
    a=np.asarray(a);b=np.asarray(b)
    difference=float(a.mean()-b.mean());se=float(math.sqrt(a.var(ddof=1)/len(a)+b.var(ddof=1)/len(b)))
    return {'weighted_minus_unweighted':difference,'pooled_standard_error':se,'budget':6*se+.005,'pass':abs(difference)<=6*se+.005}

def audit():
    manifest=json.loads((OUT/'run-manifest.json').read_text())
    prior_path=ROOT/'output/graduate-sparta-collisional-20261130/run-manifest.json'
    prior=json.loads(prior_path.read_text())
    for field in ('source_revision','executable_sha256'):
        if manifest[field]!=prior[field]: raise ValueError('Unqualified solver identity.')
    rows=load(manifest);refinements=[];analytic=[];initial=[];comparisons=[]
    for coarse,fine in ((0,1),(1,2),(2,3)):
        for eta,alpha in CASES:
            checks={f:screen([rows[(fine,eta,alpha,k)][f]-rows[(coarse,eta,alpha,k)][f] for k in range(1,5)],0.)
                    for f in ('survival','energy')}
            refinements.append({'coarse':coarse,'fine':fine,'eta':eta,'alpha':alpha,'checks':checks})
    s,e=reference(1.,LENGTH/RADIUS)
    for setting in range(4):
        analytic.append({'setting':setting,'checks':{f:screen([rows[(setting,0.,1.,k)][f] for k in range(1,5)],target)
                        for f,target in (('survival',s),('energy',e))}})
        for eta,alpha in CASES:
            initial.append({'setting':setting,'eta':eta,'alpha':alpha,
                            'checks':{'initial_energy':screen([rows[(setting,eta,alpha,k)]['initial_energy'] for k in range(1,5)],1.5)}})
    unweighted=load_unweighted(prior)
    for eta,alpha in CASES:
        if eta==0: continue
        comparisons.append({'eta':eta,'alpha':alpha,'checks':{f:pooled(
            [rows[(3,eta,alpha,k)][f] for k in range(1,5)],
            [unweighted[(3,eta,alpha,k)][f] for k in range(1,5)]) for f in ('survival','energy')}})
    # Missing, duplicated, stale, and nonfinite persisted-record controls.
    variants=[]
    for mode in range(4):
        bad=json.loads(json.dumps(manifest))
        if mode==0: bad['runs'].pop()
        if mode==1: bad['runs'].append(bad['runs'][0])
        if mode==2: bad['runs'][0]['steps']=1
        if mode==3: bad['runs'][0]['fnum']=float('nan')
        variants.append(bad)
    for bad in variants:
        try: load(bad)
        except ValueError: pass
        else: raise AssertionError('Invalid weighted manifest accepted.')
    item=manifest['runs'][0];text=(ROOT/item['directory']/'screen.log').read_text()
    header='Step Np c_inventory[1] c_inventory[2]'
    lines=text.splitlines();index=next(i for i,line in enumerate(lines) if line.split()==header.split())
    nonfinite=lines.copy();nonfinite[index+2]='80 1 nan 0'
    logs=[text.replace(header,'Step Np old_number old_energy'),text+'\n'+header+'\n',
          '\n'.join(lines[:index+2]),'\n'.join(nonfinite)]
    for bad in logs:
        try: parse(bad,item['particles'],item['steps'],item['initial_physical_number'],item['eta'])
        except ValueError: pass
        else: raise AssertionError('Invalid weighted log accepted.')
    groups=refinements+analytic+initial+comparisons
    passed=all(c['pass'] for group in groups for c in group['checks'].values())
    performance=[(ROOT/item['directory']/'performance.log').read_text() for item in manifest['runs']]
    rss=[int(re.search(r'(\d+)\s+maximum resident set size',v).group(1)) for v in performance]
    elapsed=[float(re.search(r'([\d.]+) real',v).group(1)) for v in performance]
    paths=[p for p in OUT.rglob('*') if p.is_file() and p.name!='evidence.json']
    paths.extend([Path(__file__),ROOT/'scientific/continuous-extraction/benchmark_sparta_weighting.py',
        ROOT/'docs/requirements/studies/S-01-SPARTA-WEIGHTING.md',prior_path,
        ROOT/'output/graduate-sparta-collisional-20261130/evidence.json'])
    evidence={'status':'WEIGHTING_CHECK_PASS' if passed else 'WEIGHTING_CHECK_FAIL','runs':len(rows),
        'refinements':refinements,'analytic':analytic,'initial_energy':initial,'unweighted_comparisons':comparisons,
        'initial_particles_per_cell':[n/(nz*nr) for n,steps,nz,nr in SETTINGS],
        'peak_rss_bytes_range':[min(rss),max(rss)],'elapsed_seconds_range':[min(elapsed),max(elapsed)],
        'rejected_manifest_controls':4,'rejected_log_controls':4,
        'scope':'Global conditional-model checks; local distribution and full-density qualification remain open.',
        'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    failures=[g for g in groups if not all(c['pass'] for c in g['checks'].values())]
    print(json.dumps({'status':evidence['status'],'runs':len(rows),'failures':failures,
                      'peak_rss_bytes_range':evidence['peak_rss_bytes_range']}))
    if not passed: raise SystemExit('Weighting checks failed; retain evidence.')

if __name__=='__main__': audit()

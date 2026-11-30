"""Local relative agreement and independent-run precision checks."""
import hashlib
import itertools
import json
import math
from pathlib import Path
import re
import numpy as np
from audit_sparta_local import parse, analytic, TIMES
from benchmark_sparta_local_precision import ROOT, OUT, TEMPLATE, SETTINGS, ETAS, input_text
from benchmark_sparta_collisional import MASS, K, TEMP, RADIUS, LENGTH, rate

EXPECTED=set(itertools.product(range(4),ETAS,range(1,9)))
FIELDS=('inventory','axial_energy','transverse_energy')

def agreement(values,target,scale):
    target=float(target);scale=float(scale)
    if not math.isfinite(scale) or scale<=0: raise ValueError('Relative comparison needs a positive finite scale.')
    v=np.asarray(values,dtype=float)
    if len(v)!=8 or not np.isfinite(v).all(): raise ValueError('Eight finite independent runs required.')
    mean=float(v.mean());se=float(v.std(ddof=1)/math.sqrt(len(v)))
    limit=6*se+.01*scale
    return {'mean':mean,'target':float(target),'standard_error':se,'local_scale':float(scale),
            'budget':limit,'relative_error':abs(mean-target)/scale,'pass':abs(mean-target)<=limit}

def precision(values):
    v=np.asarray(values,dtype=float)
    if len(v)!=8 or not np.isfinite(v).all(): raise ValueError('Eight finite independent runs required.')
    mean=float(v.mean())
    if mean<=0: raise ValueError('Precision comparison needs a positive local mean.')
    se=float(v.std(ddof=1)/math.sqrt(len(v)))
    return {'mean':mean,'standard_error':se,'six_se_relative':6*se/mean,'budget_relative':.05,'pass':6*se<=.05*mean}

def load(manifest):
    templates={str((TEMPLATE/f's0-e{eta}-k1/in.cylinder').relative_to(ROOT)) for eta in ETAS}
    if set(manifest['template_sha256'])!=templates: raise ValueError('Unexpected input templates.')
    qualified=json.loads((TEMPLATE/'evidence.json').read_text())['sha256']
    for name,digest in manifest['template_sha256'].items():
        if qualified[name]!=digest: raise ValueError('Template does not match qualified evidence.')
        if hashlib.sha256((ROOT/name).read_bytes()).hexdigest()!=digest: raise ValueError('Input template changed.')
    rows={};sigma=math.sqrt(K*TEMP/MASS)
    for item in manifest['runs']:
        key=tuple(item[k] for k in ('setting','eta','key'))
        if key not in EXPECTED or key in rows or item['returncode']!=0: raise ValueError('Invalid precision run.')
        setting,eta,seed=key;n,steps,nz,nr=SETTINGS[setting]
        if tuple(item[k] for k in ('particles','steps','axial_cells','radial_cells'))!=(n,steps,nz,nr):
            raise ValueError('Stale precision resolution.')
        density=(eta if eta else 1.)*sigma/(rate(sigma,1.)*RADIUS)
        number=density*math.pi*RADIUS**2*LENGTH
        if not math.isfinite(item['initial_physical_number']) or abs(item['initial_physical_number']/number-1)>1e-12:
            raise ValueError('Invalid precision normalization.')
        directory=ROOT/item['directory']
        if directory!=OUT/f's{setting}-e{eta}-k{seed}': raise ValueError('Unexpected precision directory.')
        template=TEMPLATE/f's0-e{eta}-k1/in.cylinder'
        expected_input=input_text(template.read_text(),n,steps,nz,nr,seed,density)
        if (directory/'in.cylinder').read_text()!=expected_input: raise ValueError('Native input differs from declared settings.')
        rows[key]=parse((directory/'screen.log').read_text(),n,steps,nz,nr,number,eta)
    if set(rows)!=EXPECTED: raise ValueError('Incomplete precision campaign.')
    return rows

def audit():
    manifest=json.loads((OUT/'run-manifest.json').read_text())
    previous=TEMPLATE/'run-manifest.json';identity=json.loads(previous.read_text())
    for field in ('source_revision','executable_sha256'):
        if manifest[field]!=identity[field]: raise ValueError('Unqualified native identity.')
    rows=load(manifest);refs={q:analytic(q) for q in TIMES}
    analytic_checks=[];refinements=[];precision_checks=[]
    for setting,ti,b in itertools.product(range(4),range(5),range(4)):
        checks={field:agreement([rows[(setting,0.,k)][ti]['moments'][b,j] for k in range(1,9)],
                                refs[TIMES[ti]][b,j],refs[TIMES[ti]][b,j]) for j,field in enumerate(FIELDS)}
        analytic_checks.append({'setting':setting,'q':TIMES[ti],'annulus':b,'checks':checks})
    for (coarse,fine),eta,ti,b in itertools.product(((0,1),(1,2),(2,3)),ETAS,range(5),range(4)):
        checks={}
        for j,field in enumerate(FIELDS):
            a=np.array([rows[(coarse,eta,k)][ti]['moments'][b,j] for k in range(1,9)])
            z=np.array([rows[(fine,eta,k)][ti]['moments'][b,j] for k in range(1,9)])
            checks[field]=agreement(z-a,0.,float(abs(a.mean())))
        refinements.append({'coarse':coarse,'fine':fine,'eta':eta,'q':TIMES[ti],'annulus':b,'checks':checks})
    for eta,ti,b in itertools.product(ETAS,range(5),range(4)):
        checks={field:precision([rows[(3,eta,k)][ti]['moments'][b,j] for k in range(1,9)]) for j,field in enumerate(FIELDS)}
        if eta==0:
            for j,field in enumerate(FIELDS):
                c=checks[field];c['budget_scale']='analytic';c['six_se_relative']=float(6*c['standard_error']/refs[TIMES[ti]][b,j])
                c['pass']=c['six_se_relative']<=.05
        precision_checks.append({'eta':eta,'q':TIMES[ti],'annulus':b,'checks':checks})
    for mode in range(5):
        bad=json.loads(json.dumps(manifest))
        if mode==0: bad['runs'].pop()
        if mode==1: bad['runs'].append(bad['runs'][0])
        if mode==2: bad['runs'][0]['steps']=1
        if mode==3: bad['runs'][0]['initial_physical_number']=float('nan')
        if mode==4: bad['template_sha256'][next(iter(bad['template_sha256']))]='0'*64
        try: load(bad)
        except ValueError: pass
        else: raise AssertionError('Invalid precision manifest accepted.')
    # Large uncertainty can pass agreement but must fail the separate precision criterion.
    noisy=np.array([.5,1.5]*4)
    assert agreement(noisy,1.,1.)['pass'] and not precision(noisy)['pass']
    assert precision(np.ones(8))['pass'] and not agreement(np.ones(8)*1.1,1.,1.)['pass']
    for bad in (0.,-1.,float('nan')):
        try: agreement(np.ones(8),1.,bad)
        except ValueError: pass
        else: raise AssertionError('Invalid relative scale accepted.')
    template=(TEMPLATE/'s0-e0.0-k1/in.cylinder').read_text()
    density=math.sqrt(K*TEMP/MASS)/(rate(math.sqrt(K*TEMP/MASS),1.)*RADIUS)
    for bad in (template.replace('stats 20','stats 40'),template+'\nseed 1\n'):
        try: input_text(bad,*SETTINGS[0],1,density)
        except ValueError: pass
        else: raise AssertionError('Stale or duplicated native template accepted.')
    occupancy=[]
    for eta,ti in itertools.product(ETAS,range(5)):
        occupancy.append({'eta':eta,'q':TIMES[ti],**{f:float(np.mean([rows[(3,eta,k)][ti][f] for k in range(1,9)]))
            for f in ('axis_mean_particles','empty_fraction','below_two_fraction','computational_count')}})
    groups=analytic_checks+refinements+precision_checks
    failures=[g for g in groups if not all(c['pass'] for c in g['checks'].values())]
    performance=[(ROOT/item['directory']/'performance.log').read_text() for item in manifest['runs']]
    rss=[int(re.search(r'(\d+)\s+maximum resident set size',v).group(1)) for v in performance]
    elapsed=[float(re.search(r'([\d.]+) real',v).group(1)) for v in performance]
    paths=[p for p in OUT.rglob('*') if p.is_file() and p.name!='evidence.json']
    paths.extend([Path(__file__),ROOT/'scientific/continuous-extraction/benchmark_sparta_local_precision.py',
                  ROOT/'scientific/continuous-extraction/audit_sparta_local.py',
                  ROOT/'scientific/continuous-extraction/benchmark_sparta_weighting.py',
                  ROOT/'scientific/continuous-extraction/benchmark_sparta_collisional.py',
                  ROOT/'docs/requirements/studies/S-01-SPARTA-LOCAL-PRECISION.md',previous,TEMPLATE/'evidence.json',
                  ROOT/'scientific/continuous-extraction/benchmark_sparta_local.py'])
    paths.extend(ROOT/name for name in manifest['template_sha256'])
    evidence={'status':'LOCAL_PRECISION_PASS' if not failures else 'LOCAL_PRECISION_FAIL','runs':len(rows),
        'analytic_checks':analytic_checks,'refinements':refinements,'precision_checks':precision_checks,'failed_groups':failures,
        'final_setting_occupancy':occupancy,'peak_rss_bytes_range':[min(rss),max(rss)],'elapsed_seconds_range':[min(elapsed),max(elapsed)],
        'rejected_manifest_controls':5,'rejected_template_controls':2,'screen_regressions':'PASS',
        'scope':'Finite relative moment screens. Not a confidence guarantee, full distribution, full-density, or device qualification.',
        'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({'status':evidence['status'],'failed_groups':failures,'occupancy':occupancy,
                      'peak_rss_bytes_range':evidence['peak_rss_bytes_range']}))
    if failures: raise SystemExit('Declared local precision criteria failed; retain all evidence.')

if __name__=='__main__': audit()

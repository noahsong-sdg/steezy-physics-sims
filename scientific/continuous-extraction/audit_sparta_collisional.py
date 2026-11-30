"""Declared refinement and independent-method checks for conditional VSS runs."""
import hashlib
import itertools
import json
import math
import re
from pathlib import Path
import numpy as np
from scipy.special import gamma
from audit_sparta_cylinder import stats, screen
from audit_neutral_cylinder import load as load_rust
from benchmark_sparta_collisional import ROOT, OUT, SETTINGS, MASS, K, TEMP, RADIUS, rate

EXPECTED=set(itertools.product(range(4),(.1,1.,3.,10.),(1.,1.5,2.),range(1,5)))

def load(manifest):
    rows={}
    sigma=math.sqrt(K*TEMP/MASS)
    for item in manifest['runs']:
        key=tuple(item[k] for k in ('setting','eta','alpha','key'))
        if key not in EXPECTED or key in rows or item['returncode']!=0:
            raise ValueError('Invalid or duplicate collisional run.')
        setting,eta,alpha,seed=key
        n,steps,nz,nr=SETTINGS[setting]
        if tuple(item[k] for k in ('particles','steps','axial_cells','radial_cells'))!=(n,steps,nz,nr):
            raise ValueError('Stale resolution metadata.')
        density=eta*sigma/(rate(sigma,1.)*RADIUS)
        for field,target in (('initial_density_m3',density),('initial_pressure_pa',density*K*TEMP)):
            if not math.isfinite(item[field]) or abs(item[field]/target-1)>1e-12:
                raise ValueError('Invalid density or pressure.')
        directory=ROOT/item['directory']
        expected=OUT/f's{setting}-e{eta}-a{alpha}-k{seed}'
        if directory!=expected: raise ValueError('Unexpected run directory.')
        initial,final=stats(directory/'screen.log',n,steps,require_no_collisions=False)
        text=(directory/'screen.log').read_text()
        counts=[]
        for field in ('attempts','occurs'):
            matches=re.findall(r'Collide '+field+r'\s*=\s*(\d+)',text)
            if len(matches)!=1: raise ValueError('Missing or duplicate collision summary.')
            counts.append(int(matches[0]))
        if not 0<counts[1]<=counts[0]: raise ValueError('Invalid collision counts.')
        rows[key]={'survival':final[1]/n,'energy':final[2]/(n*K*TEMP),
                   'initial_energy':initial[2]/(n*K*TEMP),'accepted_per_initial':counts[1]/n}
    if set(rows)!=EXPECTED: raise ValueError('Incomplete collisional campaign.')
    return rows

def audit():
    manifest=json.loads((OUT/'run-manifest.json').read_text())
    previous=json.loads((ROOT/'output/graduate-sparta-cylinder-20261130/run-manifest.json').read_text())
    for field in ('source_revision','executable_sha256'):
        if manifest[field]!=previous[field]: raise ValueError('Unqualified solver identity.')
    rows=load(manifest)
    refinements=[]
    for coarse,fine in ((0,1),(1,2),(2,3)):
        for eta,alpha in itertools.product((.1,1.,3.,10.),(1.,1.5,2.)):
            checks={field:screen([rows[(fine,eta,alpha,k)][field]-rows[(coarse,eta,alpha,k)][field]
                                  for k in range(1,5)],0.) for field in ('survival','energy')}
            refinements.append({'coarse':coarse,'fine':fine,'eta':eta,'alpha':alpha,'checks':checks})
    rust=load_rust(ROOT/'output/graduate-neutral-cylinder-20261130/results.csv')
    comparisons=[]
    for eta,alpha in itertools.product((.1,1.),(1.,1.5,2.)):
        checks={}
        for field,rf in (('survival','remaining'),('energy','gas_energy')):
            a=np.array([rows[(3,eta,alpha,k)][field] for k in range(1,5)])
            b=np.array([rust[(3,eta,alpha,k)][rf]/16384 for k in range(1,5)])
            se=float(math.sqrt(a.var(ddof=1)/4+b.var(ddof=1)/4))
            difference=float(a.mean()-b.mean());budget=6*se+.005
            checks[field]={'sparta_minus_rust':difference,'pooled_standard_error':se,'budget':budget,'pass':abs(difference)<=budget}
        comparisons.append({'eta':eta,'alpha':alpha,'checks':checks})
    # Preserve the old collisionless invariant while allowing explicitly collisional logs.
    sample=OUT/'s0-e0.1-a1.0-k1/screen.log'
    try: stats(sample,16384,80)
    except ValueError: pass
    else: raise AssertionError('Collisionless parser accepted positive collisions.')
    stats(sample,16384,80,require_no_collisions=False)
    for item in previous['runs']:
        stats(ROOT/item['directory']/'screen.log',item['particles'],item['steps'])
    invalid=[]
    missing=json.loads(json.dumps(manifest));missing['runs'].pop();invalid.append(missing)
    duplicate=json.loads(json.dumps(manifest));duplicate['runs'].append(duplicate['runs'][0]);invalid.append(duplicate)
    stale=json.loads(json.dumps(manifest));stale['runs'][0]['steps']=40;invalid.append(stale)
    nonfinite=json.loads(json.dumps(manifest));nonfinite['runs'][0]['initial_density_m3']=float('nan');invalid.append(nonfinite)
    for bad in invalid:
        try: load(bad)
        except ValueError: pass
        else: raise AssertionError('Invalid persisted campaign accepted.')
    passed=all(c['pass'] for g in refinements+comparisons for c in g['checks'].values())
    groups=[]
    for eta,alpha in itertools.product((.1,1.,3.,10.),(1.,1.5,2.)):
        group=[rows[(3,eta,alpha,k)] for k in range(1,5)]
        groups.append({'eta':eta,'alpha':alpha,'means':{f:float(np.mean([r[f] for r in group])) for f in group[0]}})
    beta=2-2*.863
    relative_speed_moment=2**beta*gamma((beta+3)/2)/gamma(1.5)
    diagnostics=[]
    for setting,(n,steps,nz,nr) in enumerate(SETTINGS):
        for eta,alpha in itertools.product((.1,1.,3.,10.),(1.,1.5,2.)):
            sigma=math.sqrt(K*TEMP/MASS)
            density=eta*sigma/(rate(sigma,1.)*RADIUS)
            pressure=density*K*TEMP
            diagnostics.append({'setting':setting,'eta':eta,'alpha':alpha,
                'initial_viscosity_mean_free_path_over_radius':(3.14e-8*TEMP**.863/pressure)*math.sqrt(math.pi*K*TEMP/(2*MASS))/RADIUS,
                'initial_mean_collision_frequency_times_dt':density*rate(sigma,alpha)*relative_speed_moment*(RADIUS/sigma)/steps})
    performance=[(ROOT/item['directory']/'performance.log').read_text() for item in manifest['runs']]
    rss=[int(re.search(r'(\d+)\s+maximum resident set size',v).group(1)) for v in performance]
    elapsed=[float(re.search(r'([\d.]+) real',v).group(1)) for v in performance]
    occupancy=[{'setting':i,'initial_mean_particles_per_cell':n/(nz*nr),
                'initial_expected_axis_cell_particles':n/(nz*nr*nr)} for i,(n,steps,nz,nr) in enumerate(SETTINGS)]
    paths=[p for p in OUT.rglob('*') if p.is_file() and p.name!='evidence.json']
    paths.extend([Path(__file__),ROOT/'scientific/continuous-extraction/audit_sparta_cylinder.py',
                  ROOT/'scientific/continuous-extraction/benchmark_sparta_collisional.py',
                  ROOT/'docs/requirements/studies/S-01-SPARTA-COLLISIONAL.md',
                  ROOT/'output/graduate-neutral-cylinder-20261130/results.csv'])
    evidence={'status':'MATCHED_COLLISIONAL_PASS' if passed else 'MATCHED_COLLISIONAL_FAIL','runs':len(rows),
              'refinements':refinements,'rust_comparisons':comparisons,'highest_count_groups':groups,
              'initial_occupancy':occupancy,'initial_regime_diagnostics':diagnostics,
              'peak_rss_bytes_range':[min(rss),max(rss)],'elapsed_seconds_range':[min(elapsed),max(elapsed)],'rejected_manifest_controls':4,
              'collisionless_default_regression':'PASS; positive collisions rejected; all 16 old runs accepted',
              'scope':'Conditional single-species elastic VSS model. Not lithium cross-section validation, full-density convergence, or device validation.',
              'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k not in ('sha256','refinements','highest_count_groups')}))
    if not passed: raise SystemExit('Declared collisional comparison failed; retain evidence.')

if __name__=='__main__': audit()

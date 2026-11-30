"""Independent analytic checks of native SPARTA cylinder outputs."""
import hashlib
import itertools
import json
import math
from pathlib import Path
import re
import tempfile
import numpy as np
from audit_ballistic_wall import reference
from audit_neutral_cylinder import load as load_rust

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-sparta-cylinder-20261130'
EXPECTED=set(itertools.product((16384,65536),(40,80),range(1,5)))

def stats(path,n,steps,require_no_collisions=True):
    lines=path.read_text().splitlines()
    starts=[i for i,line in enumerate(lines) if line.split()==['Step','Np','c_energy']]
    if len(starts)!=1: raise ValueError('Missing or duplicate SPARTA statistics header.')
    rows=[]
    for line in lines[starts[0]+1:starts[0]+3]:
        parts=line.split()
        if len(parts)!=3: raise ValueError('Malformed SPARTA statistic row.')
        values=[float(x) for x in parts]
        if not all(math.isfinite(x) for x in values): raise ValueError('Nonfinite SPARTA statistics.')
        rows.append(values)
    if len(rows)!=2 or rows[0][:2]!=[0,n] or rows[1][0]!=steps:
        raise ValueError('Stale or incomplete SPARTA run.')
    if rows[1][1]!=int(rows[1][1]) or not 0<=rows[1][1]<=n or any(r[2]<0 for r in rows):
        raise ValueError('Invalid particle count or energy.')
    if require_no_collisions and not any('Collide occurs    = 0 ' in line for line in lines):
        raise ValueError('Collisionless run has an invalid collision summary.')
    if not any(line=='Axisymm bad moves = 0' for line in lines):
        raise ValueError('Axisymmetric movement reported errors.')
    return rows

def screen(values,target):
    target=float(target);v=np.asarray(values);mean=float(v.mean());se=float(v.std(ddof=1)/math.sqrt(len(v)))
    limit=6*se+.005
    return {'mean':mean,'target':target,'standard_error':se,'budget':limit,'pass':abs(mean-target)<=limit}

def audit():
    manifest=json.loads((OUT/'run-manifest.json').read_text());runs={};paths=[]
    for item in manifest['runs']:
        key=tuple(item[k] for k in ('particles','steps','key'))
        if key not in EXPECTED or key in runs or item['returncode']!=0: raise ValueError('Invalid SPARTA manifest run.')
        directory=ROOT/item['directory'];n,steps,_=key
        initial,final=stats(directory/'screen.log',n,steps)
        norm=n*manifest['boltzmann_j_k']*manifest['temperature_k']
        performance=(directory/'performance.log').read_text()
        rss=int(re.search(r'(\d+)\s+maximum resident set size',performance).group(1))
        elapsed=float(re.search(r'([\d.]+) real',performance).group(1))
        runs[key]={'survival':final[1]/n,'energy':final[2]/norm,'initial_energy':initial[2]/norm,'peak_rss_bytes':rss,'elapsed_seconds':elapsed}
        paths.extend(directory/name for name in ('in.cylinder','screen.log','solver.log','performance.log'))
    if set(runs)!=EXPECTED: raise ValueError('Incomplete SPARTA manifest.')
    s,e=reference(1.,20/3);groups=[]
    for n,steps in itertools.product((16384,65536),(40,80)):
        group=[runs[(n,steps,k)] for k in range(1,5)]
        groups.append({'particles':n,'steps':steps,'checks':{field:screen([r[field] for r in group],target)
                       for field,target in (('survival',s),('energy',e),('initial_energy',1.5))}})
    refinement=[]
    for n in (16384,65536):
        refinement.append({'particles':n,'checks':{field:screen([runs[(n,80,k)][field]-runs[(n,40,k)][field] for k in range(1,5)],0.)
                           for field in ('survival','energy')}})
    rust_path=ROOT/'output/graduate-neutral-cylinder-20261130/results.csv';rust=load_rust(rust_path)
    comparisons={}
    for field,rust_field in (('survival','remaining'),('energy','gas_energy')):
        ours=np.array([rust[(3,0.,1.,k)][rust_field]/16384 for k in range(1,5)])
        external=np.array([runs[(16384,40,k)][field] for k in range(1,5)])
        se=float(math.sqrt(ours.var(ddof=1)/4+external.var(ddof=1)/4));difference=float(external.mean()-ours.mean())
        comparisons[field]={'sparta_minus_rust':difference,'pooled_standard_error':se,'budget':6*se+.005,'within_diagnostic_screen':abs(difference)<=6*se+.005}
    # Exercise the log parser against stale, missing, duplicated, and nonfinite output.
    original=OUT/'n16384-s40-k1/screen.log';text=original.read_text();lines=text.splitlines()
    header=next(i for i,line in enumerate(lines) if line.split()==['Step','Np','c_energy'])
    bad=lines.copy();bad[header+2]='40 100 nan'
    variants=[text.replace('Step Np c_energy','Step Np old_energy'), '\n'.join(lines[:header+2]),
              text+'\nStep Np c_energy\n0 16384 1\n40 100 1\n','\n'.join(bad)]
    with tempfile.TemporaryDirectory() as directory:
        for i,variant in enumerate(variants):
            p=Path(directory)/f'{i}.log';p.write_text(variant)
            try: stats(p,16384,40)
            except ValueError: pass
            else: raise AssertionError('Invalid SPARTA log accepted.')
    passed=all(c['pass'] for g in groups+refinement for c in g['checks'].values())
    paths.extend([Path(__file__),ROOT/'scientific/continuous-extraction/benchmark_sparta_cylinder.py',
                  ROOT/'scientific/continuous-extraction/audit_ballistic_wall.py',rust_path,
                  ROOT/'docs/requirements/studies/S-01-SPARTA-CYLINDER.md',OUT/'run-manifest.json',OUT/'li.species'])
    mass=manifest['mass_kg'];k=manifest['boltzmann_j_k'];t=manifest['temperature_k'];radius=manifest['radius_m']
    mu=3.14e-8*t**.863
    lambda_ratio=(mu/10)*math.sqrt(math.pi*k*t/(2*mass))/radius
    h=lambda_ratio/3;ell=manifest['length_m']/radius
    axisymmetric_cells=math.ceil(1/h)*math.ceil(ell/h)
    three_d_volume_estimate=math.pi*ell/h**3
    storage={'basis':'Initial bulk viscosity mean-free-path convention; uniform cell-side target lambda/3; 20 particles/cell is a planning choice.',
             'lambda_over_radius':lambda_ratio,'cell_side_over_radius_target':h,'axisymmetric_uniform_cells':axisymmetric_cells,
             'three_dimensional_volume_cell_estimate':three_d_volume_estimate,
             'axisymmetric_particle_phase_payload_bytes':axisymmetric_cells*20*48,
             'three_dimensional_particle_phase_payload_bytes':three_d_volume_estimate*20*48,
             'scope':'Six double coordinates per particle only. No IDs, weights, grid, allocation overhead, or solver workspace. Not measured peak memory.'}
    evidence={'initial_dense_geometry_planning':storage,'status':'COLLISIONLESS_REFERENCE_PASS' if passed else 'COLLISIONLESS_REFERENCE_FAIL','runs':16,'groups':groups,'time_refinement':refinement,
              'rust_comparison':comparisons,'peak_rss_bytes_range':[min(r['peak_rss_bytes'] for r in runs.values()),max(r['peak_rss_bytes'] for r in runs.values())],
              'elapsed_seconds_range':[min(r['elapsed_seconds'] for r in runs.values()),max(r['elapsed_seconds'] for r in runs.values())],
              'rejected_log_controls':4,'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k not in ('sha256','groups','time_refinement')}))
    if not passed: raise SystemExit('SPARTA comparison failed its declared budget.')

if __name__=='__main__': audit()

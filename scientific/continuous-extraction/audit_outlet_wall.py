"""Independent continuum comparison for conditional wall capture and extraction."""
import csv
import hashlib
import itertools
import json
from pathlib import Path
import tempfile
import numpy as np
from outlet_continuum import continuum
from audit_outlet_regions import load as load_original, OUT as ORIGINAL
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-outlet-wall-20261130'
HEADER='tau_s,width,wall_tau,cells,purity,recovery,product_rate,inventory,balance,steady_error,wall_fraction,wall_light_fraction'.split(',')
CASES=set(itertools.product((.05,.5,5.),(.125,.25,.5),(0.,1.,10.),(32,64,128,256)))
def load(path):
    result={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:raise ValueError('Stale wall/extraction schema.')
        for row in reader:
            values=np.array([float(row[k]) for k in HEADER]);key=tuple(values[:4]);v=values[4:]
            if key not in CASES or key in result or not np.isfinite(values).all():raise ValueError('Invalid wall/extraction case.')
            if np.min(v)<0 or np.max(v[[0,1,6,7]])>1 or v[2]*v[3]==0:raise ValueError('Invalid physical output.')
            result[key]=v
    if set(result)!=CASES:raise ValueError('Incomplete wall/extraction campaign.')
    return result

def audit():
    first=json.loads((OUT/'first-eight-intervals-evidence.json').read_text())
    for archive,key in [('first-eight-intervals.csv','output/graduate-outlet-wall-20261130/results.csv'),
                        ('first-eight-intervals-source.rs','scientific/continuous-extraction/outlet_regions.rs'),
                        ('initial-protocol.md','docs/requirements/studies/S-01-OUTLET-WALL.md')]:
        if hashlib.sha256((OUT/archive).read_bytes()).hexdigest()!=first['sha256'][key]:
            raise ValueError('Retained first-campaign identity changed.')
    rows=load(OUT/'results.csv');old=load_original(ORIGINAL/'results.csv');checks=[];failures=[];finest=[]
    for tau,width,wall in itertools.product((.05,.5,5.),(.125,.25,.5),(0.,1.,10.)):
        coarse,dc=continuum(tau,width,33,1e-7,wall_tau=wall)
        target,d=continuum(tau,width,65,1e-9,wall_tau=wall)
        capture=np.array([d['wall_fraction'],d['wall_light_fraction']])
        resolution=float(np.max(np.abs(coarse/target-1)))
        capture_resolution=max(abs(dc[k]-d[k]) for k in ('wall_fraction','wall_light_fraction'))
        fine=rows[tau,width,wall,256];previous=rows[tau,width,wall,128]
        comparison=float(np.max(np.abs(fine[:4]/target-1)))
        capture_error=float(np.max(np.abs(fine[6:]-capture)))
        refinement=float(np.max(np.abs(previous[:4]/fine[:4]-1)))
        capture_refinement=float(np.max(np.abs(previous[6:]-fine[6:])))
        if resolution>=1e-6 or capture_resolution>=1e-6 or d['species_balance']>=1e-8:
            failures.append([tau,width,wall,'continuum_resolution_or_balance'])
        if comparison>=.002 or capture_error>=.002:failures.append([tau,width,wall,'independent_comparison'])
        if refinement>=.002 or capture_refinement>=.002:failures.append([tau,width,wall,'refinement'])
        for n in (32,64,128,256):
            value=rows[tau,width,wall,n]
            if value[4]>=1e-9 or value[5]>=1e-8:failures.append([tau,width,wall,n,'ledger_or_steady_balance'])
            if wall==0 and (not np.array_equal(value[:6],old[tau,width,n]) or np.any(value[6:]!=0)):
                failures.append([tau,width,n,'zero_capture_compatibility'])
        checks.append({'tau_s':tau,'width':width,'wall_tau':wall,'continuum_resolution_error':resolution,
                       'capture_resolution_error':capture_resolution,'continuum_species_balance':d['species_balance'],
                       'max_relative_comparison':comparison,'max_absolute_capture_error':capture_error,
                       'max_relative_refinement':refinement,'max_absolute_capture_refinement':capture_refinement})
        finest.append({'tau_s':tau,'width':width,'wall_tau':wall,**dict(zip(HEADER[4:],fine.tolist()))})
    lines=(OUT/'results.csv').read_text().splitlines();nan=lines.copy();parts=nan[1].split(',');parts[4]='nan';nan[1]=','.join(parts)
    stale=lines.copy();parts=stale[1].split(',');parts[2]='2';stale[1]=','.join(parts)
    rejected=0
    with tempfile.TemporaryDirectory() as directory:
        for variant in (['old,schema',*lines[1:]],lines[:-1],lines+[lines[1]],nan,stale):
            path=Path(directory)/'invalid.csv';path.write_text('\n'.join(variant)+'\n')
            try:load(path)
            except ValueError:rejected+=1
            else:raise AssertionError('Invalid persisted wall case accepted.')
    paths=[Path(__file__),ROOT/'scientific/continuous-extraction/outlet_wall.rs',ROOT/'scientific/continuous-extraction/outlet_regions.rs',
           ROOT/'scientific/continuous-extraction/reference.rs',ROOT/'scientific/continuous-extraction/outlet_continuum.py',
           ROOT/'docs/requirements/studies/S-01-OUTLET-WALL.md',OUT/'results.csv',ORIGINAL/'results.csv',OUT/'first-eight-intervals.csv',OUT/'first-eight-intervals-source.rs',
           OUT/'initial-protocol.md',OUT/'first-eight-intervals-evidence.json',OUT/'first-eight-intervals-test.log']
    evidence={'status':'PASS' if not failures else 'FAIL','checks':checks,'finest':finest,'failed_checks':failures,
              'rejected_persisted_controls':rejected,
              'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},
              'scope':'Irreversible prescribed wall capture. No physical material or device validation.'}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps(evidence))
    if failures:raise SystemExit('Wall/extraction criteria failed; preserve evidence.')
if __name__=='__main__':audit()

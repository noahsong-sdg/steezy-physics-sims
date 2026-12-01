"""Independent integrated-charge and electrical-account reconstruction."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-decision-closure-20261130'
SOURCE=ROOT/'output/graduate-study-losses-20261130'
KEY=['tau_s','wall_strength','cells','steps']
PARAM=['fraction','collision_hz','conductivity_s_m','lifetime_s']


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def read(path):
    with path.open() as stream:
        return [{k:float(v) for k,v in r.items()} for r in csv.DictReader(stream)]


def prediction(source,p):
    fraction,collision,sigma,lifetime=p
    ratio=fraction/(1-fraction)
    n0=10*math.pi*.12**2*.8/(1.380649e-23*500)
    chi=5.391719*1.602176634e-19
    inventory_change=(source['remaining_inventory']-1)*n0*ratio*chi/(5*source['tau_s'])
    birth_average=source['ion_floor_w_at_1s']*ratio/(.01/.99)/lifetime+inventory_change
    supply=source['ohmic_w']/sigma
    slip=source['slip_w']*(.01/.99)*10000/(ratio*collision)
    light_rate=source['product_kg_s']*source['purity']/(1.66053906892e-27*(7-source['purity']))
    partial=source['neutral_drive_w']+slip+supply
    return dict(inventory_change_w=inventory_change,stationary_w=birth_average-inventory_change,birth_w=birth_average,
        slip_w=slip,supply_w=supply,electron_gap_w=birth_average-supply,
        minimum_lifetime_s=source['ion_floor_w_at_1s']*ratio/(.01/.99)/(supply-inventory_change),
        production_only_possible=float(birth_average>=0),supply_not_excluded=float(0<=birth_average<=supply),
        partial_input_w=partial,j_per_light_atom=partial/light_rate,
        purity=source['purity'],recovery=source['recovery'],product_kg_s=source['product_kg_s'])


def audit(rows):
    originals=read(SOURCE/'separator.csv')
    source_index={tuple(r[k] for k in KEY):r for r in originals}
    parameters=list(itertools.product([.005,.01,.02],[5000.,10000.,20000.],[.5,1.,2.],[.01,.1,1.]))
    expected={key+p for key in source_index for p in parameters}
    keys=[tuple(r[k] for k in KEY+PARAM) for r in rows]
    if len(keys)!=4860 or set(keys)!=expected: raise ValueError('Missing, duplicate, stale, or undeclared decision row.')
    if any(not math.isfinite(v) for r in rows for v in r.values()): raise ValueError('Nonfinite decision output.')
    for row,key in zip(rows,keys):
        values=prediction(source_index[key[:4]],key[4:])
        for name,value in values.items():
            absolute=1e-30 if name=='j_per_light_atom' else 1e-12
            if not math.isclose(row[name],value,rel_tol=1e-10,abs_tol=absolute):
                raise ValueError(f'Incorrect {name} at {key}')
    fine=[r for r in rows if r['cells']==128 and r['steps']==2048]
    zero=[r for r in fine if r['wall_strength']==0]
    return dict(passed=True,rows=len(rows),fineRows=len(fine),
        stationaryControls=len(zero),stationarySupplyFailures=sum(r['supply_not_excluded']==0 for r in zero),
        negativeBirthRows=sum(r['production_only_possible']==0 for r in fine),
        notExcludedRows=sum(r['supply_not_excluded']==1 for r in fine),
        zeroWallConductivityCeilingRangeSM=[min(r['supply_w']*r['conductivity_s_m']/r['birth_w'] for r in zero),max(r['supply_w']*r['conductivity_s_m']/r['birth_w'] for r in zero)],
        zeroWallMinimumLifetimeRangeS=[min(r['minimum_lifetime_s'] for r in zero),max(r['minimum_lifetime_s'] for r in zero)],
        interpretation='Necessary integrated-charge screen on prescribed neutral trajectories, not a coupled discharge.',
        qualified=False,appIntegrationAllowed=False)


if __name__=='__main__':
    previous=json.loads((SOURCE/'separator-evidence.json').read_text())
    if previous['passed'] is not True: raise ValueError('The neutral study did not pass.')
    for path,digest in previous['SHA256'].items():
        if sha(path)!=digest: raise ValueError(f'Changed neutral dependency: {path}')
    result=audit(read(OUT/'separator.csv'))
    paths=[Path(__file__),Path(__file__).with_name('decision.rs'),OUT/'separator.csv',SOURCE/'separator.csv',SOURCE/'separator-evidence.json']
    result['SHA256']={str(p):sha(p) for p in paths}
    (OUT/'separator-evidence.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='SHA256'},indent=2))

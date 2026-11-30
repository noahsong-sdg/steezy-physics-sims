"""Check the wall-loss study and its conditional discharge-demand screens."""
import csv
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-study-losses-20261130'


def audit(rows):
    expected = {(tau, wall, cells, steps) for tau in [.05, .5, 5.] for wall in [0., .1, 1., 10.]
        for cells, steps in [(32,2048),(64,2048),(128,512),(128,1024),(128,2048)]}
    keys = [(r['tau_s'], r['wall_strength'], r['cells'], r['steps']) for r in rows]
    if len(keys) != len(expected) or set(keys) != expected:
        raise ValueError('Missing, duplicate, stale, or undeclared wall rows.')
    if any(not math.isfinite(v) for r in rows for v in r.values()):
        raise ValueError('Nonfinite wall result.')
    index = dict(zip(keys, rows))
    checks = [max(r[k] for k in ['species_error','momentum_error','energy_error']) < 1e-10
              and r['numerical_fraction'] < .01 for r in rows]
    changes = []
    observables = ['purity','recovery','product_kg_s','wall_available_fraction','wall_light_fraction',
        'omega_rad_s','neutral_drive_w','slip_w','bath_into_gas_w','wall_export_w','remaining_inventory']
    for tau in [.05,.5,5.]:
        for wall in [0.,.1,1.,10.]:
            fine = index[tau,wall,128,2048]
            for dimension, cells, steps in [('space',64,2048),('time',128,1024)]:
                coarse = index[tau,wall,cells,steps]
                errors = {k:abs(coarse[k]-fine[k])/max(abs(fine[k]),1e-30) for k in observables}
                changes.append(dict(tau=tau,wall=wall,dimension=dimension,errors=errors,passed=max(errors.values())<.01))
    # The original zero-wall process account is an independent retained control.
    with (ROOT/'output/graduate-process-studies-20261130/separator.csv').open() as stream:
        baseline = [r for r in csv.DictReader(stream) if r['case']=='baseline']
    mapping = {'purity':'integrated_purity','recovery':'available_light_recovery',
               'product_kg_s':'average_product_kg_s','omega_rad_s':'omega_rad_s',
               'neutral_drive_w':'average_drive_w','bath_into_gas_w':'average_bath_into_gas_w'}
    for previous in baseline:
        row = index[float(previous['tau_s']),0.,int(previous['cells']),int(previous['steps'])]
        checks.extend(math.isclose(row[k],float(previous[v]),rel_tol=1e-12,abs_tol=1e-30) for k,v in mapping.items())
    fine = []
    for tau in [.05,.5,5.]:
        for wall in [0.,.1,1.,10.]:
            row = dict(index[tau,wall,128,2048])
            mu = 3.14e-8*500**.863
            mass = (.0759*6+.9241*7)*1.66053906892e-27
            row['bulkKnProxy'] = mu/(10*row['remaining_inventory'])*math.sqrt(math.pi*1.380649e-23*500/(2*mass))/.12
            row['ionFloorToOhmic'] = {str(t):row['ion_floor_w_at_1s']/t/row['ohmic_w'] for t in [.01,.1,1.]}
            row['partialPowerWithSlipW'] = row['neutral_drive_w']+row['slip_w']+row['ohmic_w']
            fine.append(row)
    return dict(passed=all(checks) and all(r['passed'] for r in changes),
        checksPassed=all(checks),refinement=changes,fine=fine)


if __name__ == '__main__':
    with (OUT/'separator.csv').open() as stream:
        rows = [{k:float(v) for k,v in r.items()} for r in csv.DictReader(stream)]
    result = audit(rows)
    paths = [Path(__file__),Path(__file__).with_name('losses.rs'),Path(__file__).with_name('coupled.rs'),
        Path(__file__).with_name('outlet_regions.rs'),Path(__file__).with_name('reference.rs'),OUT/'separator.csv',
        ROOT/'output/graduate-process-studies-20261130/separator.csv']
    result.update(physicalQualified=False,appIntegrationAllowed=False,
        scope='Prescribed outer-wall capture and algebraic ion demands. Not a closed discharge or a measured wall law.',
        SHA256={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    (OUT/'separator-evidence.json').write_text(json.dumps(result,indent=2)+'\n')
    print('Rows:',len(rows),'final refinement comparisons:',len(result['refinement']),'passed:',result['passed'])
    if not result['passed']:
        raise SystemExit(1)

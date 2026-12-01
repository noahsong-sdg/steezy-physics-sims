"""Analytic growth/depletion comparison for the fixed-temperature film reference."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-wall-film-20261130'
HEADER = 'wall_k,temperature_ratio,initial_gas,initial_film,alpha,duration_scaled,steps,frequency_s,nstar_atoms,gas,film,captured,returned,incident_j,return_j,gas_bath_j,atom_error,energy_error'.split(',')
CASES = tuple(itertools.product((500.,574.,800.),(.5,1.,2.),(.1,1.,100.),(0.,1.),(.01,1.),(1.,10.)))
EXPECTED = {(*c,n) for c in CASES for n in (128,512,2048)}
KB, MASS = 1.380649e-23, 7*1.66053906892e-27
FLOWS = ('incident_j','return_j','gas_bath_j')


def load(path):
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Wall-film schema mismatch.')
        rows = {}
        for item in reader:
            row = {k:float(item[k]) for k in HEADER}
            key = tuple(row[k] for k in HEADER[:7])
            if any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Nonfinite wall-film field.')
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared case.')
            if any(row[k]<0 for k in ('gas','film','captured','returned','incident_j','return_j')):
                raise ValueError('Negative inventory or directional account.')
            rows[key] = row
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete wall-film campaign.')
    return rows


def reference(case):
    tw, ratio, g0, f0, alpha, duration = case
    tg = tw*ratio
    pressure = math.exp(math.log(10)*(9.98831-7918.984/(tw-9.52)))
    frequency = alpha*.1/.01*math.sqrt(KB*tg/(2*math.pi*MASS))
    # Derive the count scale from the ratio of separately evaluated one-way fluxes.
    evaporation = alpha*.1*pressure/math.sqrt(2*math.pi*MASS*KB*tw)
    nstar = evaporation/frequency
    total = g0+f0
    depletion = math.inf
    if total<1:
        depletion = math.log1p(f0/(1-total))
    wet = min(duration,depletion)
    gas = 1+(g0-1)*math.exp(-wet)
    captured = wet+(g0-1)*(-math.expm1(-wet))
    if depletion<=duration:
        gas = total
        captured += total*(duration-wet)
    returned = captured+gas-g0
    incident_energy, return_energy = 2*KB*tg*nstar*captured, 2*KB*tw*nstar*returned
    bath = 1.5*KB*tg*nstar*(gas-g0)+incident_energy-return_energy
    return {'gas':gas,'film':total-gas,'captured':captured,'returned':returned,
            'frequency_s':frequency,'nstar_atoms':nstar,'incident_j':incident_energy,
            'return_j':return_energy,'gas_bath_j':bath}, depletion


def audit():
    rows = load(OUT/'results.csv')
    text = (OUT/'results.csv').read_text().splitlines()
    rejected = []
    bad = text[1].split(',');bad[HEADER.index('gas')]='nan'
    with tempfile.TemporaryDirectory() as directory:
        for name, lines in {'duplicate':text+[text[1]],'missing':text[:-1],
                            'stale_schema':['gas,film','1,0'], 'nonfinite':[text[0],','.join(bad),*text[2:]]}.items():
            path=Path(directory)/name;path.write_text('\n'.join(lines)+'\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    maxima={name:0. for name in ('atom','energy','scale','independent_inventory','time_inventory','independent_flow','time_flow')}
    checks=[]
    for key,row in rows.items():
        total=row['initial_gas']+row['initial_film']
        atom=max(abs(row['gas']+row['film']-total),abs(row['gas']-row['initial_gas']+row['captured']-row['returned']))/total
        stored=1.5*KB*row['wall_k']*row['temperature_ratio']*row['nstar_atoms']*(row['gas']-row['initial_gas'])
        residual=stored-row['gas_bath_j']+row['incident_j']-row['return_j']
        scale=abs(stored)+abs(row['gas_bath_j'])+row['incident_j']+row['return_j']
        maxima['atom']=max(maxima['atom'],atom,row['atom_error'])
        maxima['energy']=max(maxima['energy'],abs(residual)/scale,row['energy_error'])
    for case in CASES:
        ref,event=reference(case)
        fine,coarse=rows[(*case,2048)],rows[(*case,512)]
        total=case[2]+case[3]
        for name in ('frequency_s','nstar_atoms'):
            maxima['scale']=max(maxima['scale'],abs(fine[name]/ref[name]-1))
        inventory=max(abs(fine[k]-ref[k])/total for k in ('gas','film'))
        change=max(abs(coarse[k]-fine[k])/total for k in ('gas','film'))
        energy_scale=total*2*KB*max(case[0],case[0]*case[1])*ref['nstar_atoms']
        flow=max(abs(fine[k]-ref[k])/max(energy_scale,abs(ref[k])) for k in FLOWS)
        flow_change=max(abs(coarse[k]-fine[k])/max(energy_scale,abs(ref[k])) for k in FLOWS)
        for name,value in [('independent_inventory',inventory),('time_inventory',change),('independent_flow',flow),('time_flow',flow_change)]:
            maxima[name]=max(maxima[name],value)
        checks.append({'case':case,'depletion_time_scaled':event if math.isfinite(event) else None,
                       'independent_inventory':inventory,'time_inventory':change,'independent_flow':flow,'time_flow':flow_change})
    budgets={k:(1e-12 if k in ('atom','energy','scale') else .005) for k in maxima}
    passed=all(maxima[k]<budgets[k] for k in maxima)
    paths=['scientific/continuous-extraction/wall_film.rs','scientific/continuous-extraction/wall_moments.rs',
           'scientific/continuous-extraction/applicability.rs','scientific/continuous-extraction/audit_wall_film.py',
           'docs/requirements/studies/S-01-WALL-FILM.md','output/graduate-wall-film-20261130/results.csv']
    report={'status':'PASS' if passed else 'FAIL','rows':len(rows),'maximums':maxima,'budgets':budgets,
            'rejected_inputs':rejected,'checks':checks,'sha256':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths},
            'scope':'Prescribed local Maxwellian finite-film particle and kinetic-energy account; no measured surface, total wall heat, or device admission.'}
    (OUT/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k not in ('checks','sha256')},indent=2))
    assert passed,'Declared wall-film gates failed; inspect retained evidence.'


if __name__=='__main__':
    audit()

"""Independent continuous-time inventory and phase-energy comparison."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
from audit_wall_film import reference

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-wall-phase-energy-20261130'
HEADER='wall_k,temperature_ratio,initial_gas,initial_film,alpha,duration_scaled,steps,nstar_atoms,gas,film,captured,returned,cross_j,gas_bath_j,wall_bath_j,gas_change_j,film_change_j,reference_error'.split(',')
CASES=tuple(itertools.product((500.,574.,800.),(.75,1.,2.),(.1,1.,100.),(0.,1.),(.01,1.),(1.,10.)))
EXPECTED={(*c,n) for c in CASES for n in (128,512,2048)}
R=8.31446261815324
NA=6.02214076e23


def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Phase-energy schema mismatch.')
        rows={}
        for record in reader:
            row={k:float(record[k]) for k in HEADER}
            key=tuple(row[k] for k in HEADER[:7])
            if any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Nonfinite phase-energy value.')
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared case.')
            if any(row[k]<0 for k in ('gas','film','captured','returned','reference_error')):
                raise ValueError('Negative inventory or directional count.')
            rows[key]=row
    if set(rows)!=EXPECTED:
        raise ValueError('Incomplete phase-energy campaign.')
    return rows


def phase_values(tw,tg):
    coefficients=((32.46972,-2.635975,-6.327128,4.230359,.005686,-7.117319)
                  if tw<700 else (26.00896,5.632375,-4.013227,.873686,.344150,-4.199690))
    a,b,c,d,e,f=coefficients
    t=tw/1000
    ul=1000*(f-e/t+t*(a+t*(b/2+t*(c/3+t*d/4))))
    offset=159300-2.5*R*298.15
    return offset+1.5*R*tg,ul,offset+2*R*tg,offset+2*R*tw


def audit():
    rows=load(OUT/'results.csv')
    lines=(OUT/'results.csv').read_text().splitlines()
    bad=lines[1].split(',');bad[HEADER.index('wall_bath_j')]='nan'
    rejected=[]
    with tempfile.TemporaryDirectory() as directory:
        for name,content in {'duplicate':lines+[lines[1]],'missing':lines[:-1],
                             'stale_schema':['gas,film','1,1'],
                             'nonfinite':[lines[0],','.join(bad),*lines[2:]]}.items():
            path=Path(directory)/name;path.write_text('\n'.join(content)+'\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    maxima={k:0. for k in ('atom','energy','scale','reference_invariance','independent_inventory','time_inventory','independent_heat','time_heat','discrete_account')}
    comparisons=[]
    for case in CASES:
        tw,ratio,g0,f0,alpha,duration=case
        ref,event=reference(case)
        ug,ul,inc,out=phase_values(tw,tw*ratio)
        factor=ref['nstar_atoms']/NA
        base=factor*(g0+f0)*max(abs(x) for x in (ug,ul,inc,out))
        cross=factor*(ref['captured']*inc-ref['returned']*out)
        expected={'cross_j':cross,'gas_change_j':factor*(ref['gas']-g0)*ug,
                  'film_change_j':factor*(ref['film']-f0)*ul}
        expected['gas_bath_j']=expected['gas_change_j']+cross
        expected['wall_bath_j']=cross-expected['film_change_j']
        fine,coarse=rows[(*case,2048)],rows[(*case,512)]
        for steps in (128,512,2048):
            row=rows[(*case,steps)]
            maxima['atom']=max(maxima['atom'],abs(row['gas']+row['film']-g0-f0)/(g0+f0),
                               abs(row['gas']-g0+row['captured']-row['returned'])/(g0+f0))
            maxima['scale']=max(maxima['scale'],abs(row['nstar_atoms']/ref['nstar_atoms']-1))
            account_scale=base+sum(abs(row[k]) for k in expected)
            residual=row['gas_change_j']+row['film_change_j']-row['gas_bath_j']+row['wall_bath_j']
            maxima['energy']=max(maxima['energy'],abs(residual)/account_scale)
            maxima['reference_invariance']=max(maxima['reference_invariance'],row['reference_error'])
            # Use the independent atom scale, not a possibly corrupted stored scale.
            discrete_cross=factor*(row['captured']*inc-row['returned']*out)
            discrete={'cross_j':discrete_cross,'gas_change_j':factor*(row['gas']-g0)*ug,
                      'film_change_j':factor*(row['film']-f0)*ul}
            discrete['gas_bath_j']=discrete['gas_change_j']+discrete_cross
            discrete['wall_bath_j']=discrete_cross-discrete['film_change_j']
            maxima['discrete_account']=max(maxima['discrete_account'],*(abs(row[k]-v)/(base+abs(v)) for k,v in discrete.items()))
        errors={'independent_inventory':max(abs(fine[k]-ref[k])/(g0+f0) for k in ('gas','film')),
                'time_inventory':max(abs(fine[k]-coarse[k])/(g0+f0) for k in ('gas','film')),
                'independent_heat':max(abs(fine[k]-v)/max(base,abs(v)) for k,v in expected.items()),
                'time_heat':max(abs(fine[k]-coarse[k])/max(base,abs(v)) for k,v in expected.items())}
        for k,v in errors.items():
            maxima[k]=max(maxima[k],v)
        comparisons.append({'case':case,**errors})
    budgets={k:(1e-10 if k=='reference_invariance' else .005 if k.startswith(('independent_','time_')) else 1e-12) for k in maxima}
    passed=all(maxima[k]<budgets[k] for k in maxima)
    paths=['scientific/continuous-extraction/'+name for name in ('wall_phase_energy.rs','wall_film.rs','wall_moments.rs','applicability.rs','lithium_caloric.rs','audit_wall_phase_energy.py','audit_wall_film.py')]
    paths+=['docs/requirements/studies/S-01-WALL-PHASE-ENERGY.md','output/graduate-wall-phase-energy-20261130/results.csv']
    report={'status':'PASS' if passed else 'FAIL','rows':len(rows),'maximums':maxima,'budgets':budgets,
            'rejected_inputs':rejected,'comparisons':comparisons,
            'scope':'Conditional fixed-temperature bulk liquid/ideal atomic gas energy accounting. No caloric, kinetic, device, or app admission.',
            'sha256':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k not in ('comparisons','sha256')},indent=2))
    assert passed,'Declared phase-energy checks failed.'


if __name__=='__main__':
    audit()

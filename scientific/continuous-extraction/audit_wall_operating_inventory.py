"""Operating-inventory comparison and separate bulk rarefaction diagnostic."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
from audit_wall_constitutive import independent, KB, MASS, NA, ENERGIES

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-wall-operating-20261130'
HEADER='wall_k,temperature_ratio,film_fraction,alpha,duration_scaled,steps,law,initial_gas_atoms,initial_film_atoms,initial_pressure_pa,original_nstar_atoms,selected_nstar_atoms,duration_s,gas_atoms,film_atoms,captured_atoms,returned_atoms,cross_j,gas_bath_j,wall_bath_j,gas_change_j,film_change_j,atom_error,energy_error'.split(',')
CASES=tuple(itertools.product((500.,574.,800.),(.75,1.,2.),(0.,.1),(.01,1.),(1.,10.)))
EXPECTED={(*c,n,law) for c in CASES for n in (128,512,2048) for law in (0.,1.)}
VOLUME=math.pi*.12**2*.8
VOLUME_RATIO=VOLUME/.01
FREQUENCY_RATIO=(2/.12+2/.8)/10
INITIAL=10*VOLUME/(KB*500)


def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Operating-inventory schema mismatch.')
        rows={}
        for item in reader:
            row={k:float(item[k]) for k in HEADER}
            key=tuple(row[k] for k in HEADER[:7])
            if any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Nonfinite operating-inventory field.')
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared operating case.')
            if any(row[k]<0 for k in ('film_atoms','captured_atoms','returned_atoms','atom_error','energy_error')):
                raise ValueError('Negative directional inventory or residual.')
            if any(row[k]<=0 for k in ('gas_atoms','initial_gas_atoms','original_nstar_atoms','selected_nstar_atoms','duration_s')):
                raise ValueError('Nonpositive operating scale.')
            rows[key]=row
    if set(rows)!=EXPECTED:
        raise ValueError('Incomplete operating campaign.')
    return rows


def kn(temperature,pressure):
    viscosity=3.14e-8*temperature**.863
    return viscosity/pressure*math.sqrt(math.pi*KB*temperature/(2*MASS))/.12


def audit():
    rows=load(OUT/'results.csv')
    maxima={k:0. for k in ('atom','energy','scale','independent_inventory','time_inventory','independent_energy','time_energy')}
    endpoints=[];pairs=[]
    for case in CASES:
        tw,ratio,fraction,alpha,duration=case;tg=tw*ratio
        _,box_n0,_,_,_=independent((tw,ratio,1.,0.,alpha,duration),0)
        n0=box_n0*VOLUME_RATIO;g0=INITIAL/n0;f0=fraction*g0
        total=INITIAL*(1+fraction)
        for law in (0,1):
            ref,_,box_n1,box_seconds,molar_scale=independent((tw,ratio,g0,f0,alpha,duration),law)
            ref={k:v*VOLUME_RATIO for k,v in ref.items()}
            seconds=box_seconds/FREQUENCY_RATIO;n1=box_n1*VOLUME_RATIO;base=total/NA*molar_scale
            fine,coarse=rows[(*case,2048,law)],rows[(*case,512,law)]
            for steps in (128,512,2048):
                row=rows[(*case,steps,law)]
                for name,value in [('initial_gas_atoms',INITIAL),('original_nstar_atoms',n0),('selected_nstar_atoms',n1),('initial_pressure_pa',10*tg/500),('duration_s',seconds)]:
                    maxima['scale']=max(maxima['scale'],abs(row[name]/value-1))
                maxima['scale']=max(maxima['scale'],abs(row['initial_film_atoms']-fraction*INITIAL)/INITIAL)
                maxima['atom']=max(maxima['atom'],row['atom_error'],abs(row['gas_atoms']+row['film_atoms']-total)/total,abs(row['gas_atoms']-INITIAL+row['captured_atoms']-row['returned_atoms'])/total)
                residual=row['gas_change_j']+row['film_change_j']-row['gas_bath_j']+row['wall_bath_j']
                maxima['energy']=max(maxima['energy'],row['energy_error'],abs(residual)/(base+sum(abs(row[k]) for k in ENERGIES)))
            maxima['independent_inventory']=max(maxima['independent_inventory'],*(abs(fine[k]-ref[k])/total for k in ('gas_atoms','film_atoms')))
            maxima['time_inventory']=max(maxima['time_inventory'],*(abs(fine[k]-coarse[k])/total for k in ('gas_atoms','film_atoms')))
            maxima['independent_energy']=max(maxima['independent_energy'],*(abs(fine[k]-ref[k])/max(base,abs(ref[k])) for k in ENERGIES))
            maxima['time_energy']=max(maxima['time_energy'],*(abs(fine[k]-coarse[k])/max(base,abs(ref[k])) for k in ENERGIES))
            initial_pressure=INITIAL*KB*tg/VOLUME;final_pressure=fine['gas_atoms']*KB*tg/VOLUME
            assert abs(kn(tg,2*initial_pressure)/kn(tg,initial_pressure)-.5)<1e-14
            assert abs((kn(tg,final_pressure)/kn(tg,initial_pressure))/(INITIAL/fine['gas_atoms'])-1)<1e-12
            endpoints.append({'case':case,'law':law,'initial_pressure_pa':initial_pressure,'final_pressure_pa':final_pressure,
                              'initial_kn':kn(tg,initial_pressure),'final_kn':kn(tg,final_pressure),
                              'review_trigger':kn(tg,final_pressure)>.1})
        old,new=rows[(*case,2048,0)],rows[(*case,2048,1)]
        pairs.append({'case':case,'gas_difference_over_initial_total':(new['gas_atoms']-old['gas_atoms'])/total,
                      'old_wall_heat_j':old['wall_bath_j'],'candidate_wall_heat_j':new['wall_bath_j']})
    rejected=[];lines=(OUT/'results.csv').read_text().splitlines()
    bad=lines[1].split(',');bad[17]='nan'
    bad_law=lines[1].split(',');bad_law[6]='2'
    with tempfile.TemporaryDirectory() as directory:
        for name,content in {'duplicate':lines+[lines[1]],'missing':lines[:-1],'stale_schema':['gas,film','1,1'],
                             'nonfinite':[lines[0],','.join(bad),*lines[2:]],'undeclared_law':[lines[0],','.join(bad_law),*lines[2:]]}.items():
            path=Path(directory)/name;path.write_text('\n'.join(content)+'\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    budgets={k:1e-12 if k in ('atom','energy','scale') else .005 for k in maxima}
    passed=all(maxima[k]<budgets[k] for k in maxima)
    paths=['scientific/continuous-extraction/'+name for name in ('wall_operating_inventory.rs','audit_wall_operating_inventory.py','wall_constitutive_sensitivity.rs','audit_wall_constitutive.py','wall_phase_energy.rs','wall_film.rs','wall_moments.rs','applicability.rs','atomic_equilibrium.rs','lithium_caloric.rs','audit_wall_film.py','audit_wall_phase_energy.py','audit_atomic_equilibrium.py','diagnose_lithium_phase_energy.py','diagnose_lithium_janaf.py')]
    paths+=['docs/requirements/studies/S-01-WALL-OPERATING-INVENTORY.md','output/graduate-wall-operating-20261130/results.csv']
    report={'status':'PASS' if passed else 'FAIL','rows':len(rows),'maximums':maxima,'budgets':budgets,'rejected_inputs':rejected,
            'maximum_law_inventory_difference':max(abs(p['gas_difference_over_initial_total']) for p in pairs),
            'bulk_kn_review_trigger_count':sum(p['review_trigger'] for p in endpoints),'fine_endpoint_count':len(endpoints),
            'endpoints':endpoints,'pairs':pairs,'scope':'Conditional 10 Pa at 500 K closed-cylinder numerical screen. No measured operating state, Maxwellian admission, or device prediction.',
            'sha256':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k not in ('sha256','endpoints','pairs')},indent=2))
    assert passed,'Declared operating-inventory checks failed.'


if __name__=='__main__':
    audit()

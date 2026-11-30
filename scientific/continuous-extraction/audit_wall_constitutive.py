"""Verify paired physical inventories, analytic trajectories, and energy sensitivity."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
from audit_wall_film import reference, KB, MASS
from audit_wall_phase_energy import phase_values
from audit_atomic_equilibrium import entropy_reference

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-wall-constitutive-20261130'
HEADER='wall_k,temperature_ratio,initial_gas,initial_film,alpha,duration_scaled,steps,law,original_nstar_atoms,selected_nstar_atoms,duration_s,gas_atoms,film_atoms,captured_atoms,returned_atoms,cross_j,gas_bath_j,wall_bath_j,gas_change_j,film_change_j,atom_error,energy_error'.split(',')
CASES=tuple(itertools.product((500.,574.,800.),(.75,1.,2.),(.1,1.,100.),(0.,1.),(.01,1.),(1.,10.)))
EXPECTED={(*c,n,law) for c in CASES for n in (128,512,2048) for law in (0.,1.)}
R=8.31446261815324
NA=6.02214076e23
ENERGIES=('cross_j','gas_bath_j','wall_bath_j','gas_change_j','film_change_j')


def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Constitutive campaign schema mismatch.')
        rows={}
        for item in reader:
            row={k:float(item[k]) for k in HEADER}
            key=tuple(row[k] for k in HEADER[:8])
            if any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Nonfinite constitutive field.')
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared constitutive case.')
            if any(row[k]<0 for k in ('gas_atoms','film_atoms','captured_atoms','returned_atoms','atom_error','energy_error')):
                raise ValueError('Negative directional inventory or error.')
            if any(row[k]<=0 for k in ('original_nstar_atoms','selected_nstar_atoms','duration_s')):
                raise ValueError('Nonpositive physical scale.')
            rows[key]=row
    if set(rows)!=EXPECTED:
        raise ValueError('Incomplete constitutive campaign.')
    return rows


def independent(case,law):
    tw,ratio,g0,f0,alpha,duration=case
    original,_=reference(case)
    ug,ul,inc,out=phase_values(tw,tw*ratio)
    pressure=1e5*math.exp(math.log(10)*(4.98831-7918.984/(tw-9.52)))
    n0=original['nstar_atoms']
    if law==1:
        uw,ul,_,_=phase_values(tw,tw)
        sg=138.782+2.5*R*math.log(tw/298.15)
        pressure=1e5*math.exp(-((uw+R*tw-ul)-tw*(sg-entropy_reference(tw)))/(R*tw))
    n1=pressure*.01/(KB*tw*math.sqrt(ratio))
    scale=n0/n1
    population,_=reference((tw,ratio,g0*scale,f0*scale,alpha,duration))
    g,f,c,d=(n1*population[k] for k in ('gas','film','captured','returned'))
    cross=(c*inc-d*out)/NA
    dg=(g-g0*n0)*ug/NA;df=(f-f0*n0)*ul/NA
    energy={'cross_j':cross,'gas_bath_j':dg+cross,'wall_bath_j':cross-df,'gas_change_j':dg,'film_change_j':df}
    return {'gas_atoms':g,'film_atoms':f,'captured_atoms':c,'returned_atoms':d,**energy},n0,n1,duration/original['frequency_s'],max(abs(x) for x in (ug,ul,inc,out))


def audit():
    rows=load(OUT/'results.csv')
    maxima={k:0. for k in ('atom','energy','scale','independent_inventory','time_inventory','independent_energy','time_energy')}
    changed=[];pairs=[]
    for case in CASES:
        g0,f0=case[2:4]
        for law in (0,1):
            ref,n0,n1,seconds,molar_scale=independent(case,law)
            total=(g0+f0)*n0;base=total/NA*molar_scale
            fine,coarse=rows[(*case,2048,law)],rows[(*case,512,law)]
            for steps in (128,512,2048):
                row=rows[(*case,steps,law)]
                maxima['scale']=max(maxima['scale'],abs(row['original_nstar_atoms']/n0-1),abs(row['selected_nstar_atoms']/n1-1),abs(row['duration_s']/seconds-1))
                maxima['atom']=max(maxima['atom'],row['atom_error'],abs(row['gas_atoms']+row['film_atoms']-total)/total,abs(row['gas_atoms']-g0*n0+row['captured_atoms']-row['returned_atoms'])/total)
                residual=row['gas_change_j']+row['film_change_j']-row['gas_bath_j']+row['wall_bath_j']
                maxima['energy']=max(maxima['energy'],row['energy_error'],abs(residual)/(base+sum(abs(row[k]) for k in ENERGIES)))
            maxima['independent_inventory']=max(maxima['independent_inventory'],*(abs(fine[k]-ref[k])/total for k in ('gas_atoms','film_atoms')))
            maxima['time_inventory']=max(maxima['time_inventory'],*(abs(fine[k]-coarse[k])/total for k in ('gas_atoms','film_atoms')))
            maxima['independent_energy']=max(maxima['independent_energy'],*(abs(fine[k]-ref[k])/max(base,abs(ref[k])) for k in ENERGIES))
            maxima['time_energy']=max(maxima['time_energy'],*(abs(fine[k]-coarse[k])/max(base,abs(ref[k])) for k in ENERGIES))
        old,new=rows[(*case,2048,0)],rows[(*case,2048,1)]
        # Compare each discrete dry/wet decision with its own analytic endpoint.
        old_ref=independent(case,0)[0];new_ref=independent(case,1)[0]
        if (old['film_atoms']==0)!=(new['film_atoms']==0):
            assert (old_ref['film_atoms']==0)!=(new_ref['film_atoms']==0)
            changed.append(case)
        pairs.append({'case':case,'duration_s':old['duration_s'],
                      'old_film_atoms':old['film_atoms'],'candidate_film_atoms':new['film_atoms'],
                      'old_wall_heat_j':old['wall_bath_j'],'candidate_wall_heat_j':new['wall_bath_j'],
                      'gas_difference_over_initial_atoms':(new['gas_atoms']-old['gas_atoms'])/((g0+f0)*old['original_nstar_atoms'])})
    lines=(OUT/'results.csv').read_text().splitlines();bad=lines[1].split(',');bad[15]='nan'
    bad_law=lines[1].split(',');bad_law[7]='2'
    rejected=[]
    with tempfile.TemporaryDirectory() as directory:
        for name,content in {'duplicate':lines+[lines[1]],'missing':lines[:-1],
                             'stale_schema':['gas,film','1,1'],
                             'nonfinite':[lines[0],','.join(bad),*lines[2:]],
                             'undeclared_law':[lines[0],','.join(bad_law),*lines[2:]]}.items():
            path=Path(directory)/name;path.write_text('\n'.join(content)+'\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    budgets={k:1e-12 if k in ('atom','energy','scale') else .005 for k in maxima}
    passed=all(maxima[k]<budgets[k] for k in maxima)
    paths=['scientific/continuous-extraction/'+name for name in ('wall_constitutive_sensitivity.rs','audit_wall_constitutive.py','wall_phase_energy.rs','wall_film.rs','wall_moments.rs','applicability.rs','atomic_equilibrium.rs','lithium_caloric.rs','audit_wall_film.py','audit_wall_phase_energy.py','audit_atomic_equilibrium.py','diagnose_lithium_phase_energy.py','diagnose_lithium_janaf.py')]
    paths+=['docs/requirements/studies/S-01-WALL-CONSTITUTIVE-SENSITIVITY.md','output/graduate-wall-constitutive-20261130/results.csv']
    report={'status':'PASS' if passed else 'FAIL','rows':len(rows),'paired_fine_cases':len(pairs),'maximums':maxima,'budgets':budgets,
            'changed_depletion_cases':changed,'pairs':pairs,'rejected_inputs':rejected,
            'scope':'Numerical verification of conditional law sensitivity at fixed physical inventories. No admitted total-vapor, surface, wall-temperature, or device prediction.',
            'sha256':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k not in ('pairs','changed_depletion_cases','sha256')},indent=2))
    print('Changed depletion cases:',len(changed))
    assert passed,'Declared constitutive sensitivity checks failed.'


if __name__=='__main__':
    audit()

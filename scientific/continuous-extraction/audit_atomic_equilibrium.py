"""Independent entropy integration and atomic fugacity checks."""
import csv
import hashlib
import json
import math
from pathlib import Path
import tempfile
from scipy.integrate import quad
from diagnose_lithium_phase_energy import R, liquid_h
from diagnose_lithium_janaf import load as load_janaf

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-atomic-equilibrium-20261130'
HEADER='temperature_k,liquid_entropy_j_mol_k,gas_entropy_j_mol_k,log_fugacity_pa,latent_j_mol,derivative_error'.split(',')
EXPECTED={500.,574.,600.,700.,800.,1000.,1500.}
LOW=(32.46972,-2.635975,-6.327128,4.230359,.005686,74.29361)
HIGH=(26.00896,5.632375,-4.013227,.873686,.344150,66.36284)


def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Atomic equilibrium schema mismatch.')
        rows={}
        for item in reader:
            row={k:float(item[k]) for k in HEADER}
            t=row['temperature_k']
            if any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Nonfinite atomic equilibrium value.')
            if row['derivative_error']<0:
                raise ValueError('Negative absolute derivative error.')
            if t not in EXPECTED or t in rows:
                raise ValueError('Duplicate or undeclared temperature.')
            rows[t]=row
    if set(rows)!=EXPECTED:
        raise ValueError('Incomplete atomic equilibrium campaign.')
    return rows


def entropy_reference(temperature):
    a,b,c,d,e,g=LOW if temperature<700 else HIGH
    anchor=500. if temperature<700 else 800.
    t=anchor/1000
    initial=a*math.log(t)+b*t+c*t*t/2+d*t**3/3-e/(2*t*t)+g
    def cp_over_t(value):
        x=value/1000
        return (a+b*x+c*x*x+d*x**3+e/x**2)/value
    change,_=quad(cp_over_t,anchor,temperature,epsabs=1e-11,epsrel=1e-12)
    return initial+change


def audit():
    rows=load(OUT/'results.csv')
    gas_path=ROOT/'output/graduate-lithium-janaf-20261130/Li-005.txt'
    janaf=load_janaf(gas_path,'g')
    maxima={'independent_entropy':0.,'independent_fugacity':0.,'independent_latent':0.,'derivative':0.}
    comparisons=[]
    for t,row in rows.items():
        sl=entropy_reference(t)
        sg=138.782+quad(lambda x:2.5*R/x,298.15,t,epsabs=1e-10,epsrel=1e-12)[0]
        latent=159300+2.5*R*(t-298.15)-liquid_h(t)
        log_f=math.log(1e5)-(latent-t*(sg-sl))/(R*t)
        maxima['independent_entropy']=max(maxima['independent_entropy'],abs(sl/row['liquid_entropy_j_mol_k']-1),abs(sg/row['gas_entropy_j_mol_k']-1))
        maxima['independent_fugacity']=max(maxima['independent_fugacity'],abs(math.expm1(log_f-row['log_fugacity_pa'])))
        maxima['independent_latent']=max(maxima['independent_latent'],abs(latent/row['latent_j_mol']-1))
        maxima['derivative']=max(maxima['derivative'],row['derivative_error'])
        if t in janaf:
            source=janaf[t]
            source_log=math.log(1e5)-1000*source[6]/(R*t)
            comparisons.append({'temperature_k':t,'fugacity_relative_difference':math.expm1(row['log_fugacity_pa']-source_log),
                                'latent_difference_j_mol':row['latent_j_mol']-1000*source[5]})
    rejected=[];lines=(OUT/'results.csv').read_text().splitlines()
    bad=lines[1].split(',');bad[3]='nan'
    negative=lines[1].split(',');negative[-1]='-1'
    with tempfile.TemporaryDirectory() as directory:
        for name,content in {'duplicate':lines+[lines[1]],'missing':lines[:-1],
                             'stale_schema':['temperature,pressure','500,1'],
                             'nonfinite':[lines[0],','.join(bad),*lines[2:]],
                             'negative_error':[lines[0],','.join(negative),*lines[2:]]}.items():
            path=Path(directory)/name;path.write_text('\n'.join(content)+'\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    budgets={k:1e-8 if k=='derivative' else 1e-12 for k in maxima}
    passed=all(0<=maxima[k]<budgets[k] for k in maxima)
    paths=['scientific/continuous-extraction/'+name for name in ('atomic_equilibrium.rs','lithium_caloric.rs','audit_atomic_equilibrium.py','diagnose_lithium_phase_energy.py','diagnose_lithium_janaf.py')]
    paths+=['docs/requirements/studies/S-01-ATOMIC-EQUILIBRIUM.md','output/graduate-atomic-equilibrium-20261130/results.csv','output/graduate-lithium-janaf-20261130/Li-005.txt']
    report={'status':'PASS' if passed else 'FAIL','rows':len(rows),'maximums':maxima,'budgets':budgets,
            'source_comparisons_diagnostic_only':comparisons,'rejected_inputs':rejected,
            'junction_observation':(OUT/'junction.log').read_text().strip(),
            'scope':'Piecewise caloric consistency and implementation verification. No total-vapor, surface, experimental, or app admission.',
            'sha256':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k!='sha256'},indent=2))
    assert passed,'Declared atomic equilibrium checks failed.'


if __name__=='__main__':
    audit()

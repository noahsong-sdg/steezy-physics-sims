"""Source-table rounding and independent heat-capacity integration checks."""
import csv
import hashlib
import json
import math
from pathlib import Path
import tempfile
from scipy.integrate import quad

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-lithium-caloric-20261130'
HEADER='temperature_k,liquid_cp_j_mol_k,liquid_h_j_mol,liquid_h_increment_j_mol,gas_u_j_mol,gas_crossing_j_mol'.split(',')
TABLE={454.:(30.39,4800.),500.:(30.12,6200.),600.:(29.54,9180.),700.:(28.99,12110.),800.:(28.93,15000.),1000.:(28.85,20780.),1500.:(28.53,35130.)}
LOW=(32.46972,-2.635975,-6.327128,4.230359,.005686)
HIGH=(26.00896,5.632375,-4.013227,.873686,.344150)
R=8.31446261815324


def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Caloric schema mismatch.')
        rows={}
        for item in reader:
            row={k:float(item[k]) for k in HEADER}
            t=row['temperature_k']
            if any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Nonfinite caloric value.')
            if t not in TABLE or t in rows:
                raise ValueError('Duplicate or undeclared caloric state.')
            rows[t]=row
    if set(rows)!=set(TABLE):
        raise ValueError('Incomplete caloric check.')
    return rows


def cp(t):
    a,b,c,d,e=LOW if t<700 else HIGH
    x=t/1000
    return a+x*(b+x*(c+x*d))+e/x**2


def audit():
    rows=load(OUT/'results.csv')
    lines=(OUT/'results.csv').read_text().splitlines()
    rejected=[]
    bad=lines[1].split(',');bad[1]='nan'
    with tempfile.TemporaryDirectory() as directory:
        for name,text in {'duplicate':lines+[lines[1]],'missing':lines[:-1],
                          'stale_schema':['temperature,energy','500,1'],
                          'nonfinite':[lines[0],','.join(bad),*lines[2:]]}.items():
            path=Path(directory)/name;path.write_text('\n'.join(text)+'\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    maxima={'table_cp_j_mol_k':0.,'table_increment_j_mol':0.,'relative_integrated_h_change':0.,'relative_gas_formula':0.}
    for t,row in rows.items():
        display_cp,display_h=TABLE[t]
        maxima['table_cp_j_mol_k']=max(maxima['table_cp_j_mol_k'],abs(row['liquid_cp_j_mol_k']-display_cp))
        maxima['table_increment_j_mol']=max(maxima['table_increment_j_mol'],abs(row['liquid_h_increment_j_mol']-display_h))
        assert abs(row['liquid_h_j_mol']-row['liquid_h_increment_j_mol']-2380.002)<1e-9
        anchor=500. if t<700 else 800.
        integral,_=quad(cp,anchor,t,epsabs=1e-9,epsrel=1e-12)
        actual=row['liquid_h_j_mol']-rows[anchor]['liquid_h_j_mol']
        maxima['relative_integrated_h_change']=max(maxima['relative_integrated_h_change'],abs(actual-integral)/max(1.,abs(integral)))
        zero=159300-2.5*R*298.15
        for name,value in [('gas_u_j_mol',zero+1.5*R*t),('gas_crossing_j_mol',zero+2*R*t)]:
            maxima['relative_gas_formula']=max(maxima['relative_gas_formula'],abs(row[name]/value-1))
    budgets={'table_cp_j_mol_k':.0051,'table_increment_j_mol':5.1,'relative_integrated_h_change':1e-10,'relative_gas_formula':1e-12}
    passed=all(maxima[k]<budgets[k] for k in maxima)
    paths=['scientific/continuous-extraction/lithium_caloric.rs','scientific/continuous-extraction/audit_lithium_caloric.py',
           'docs/requirements/studies/S-01-LITHIUM-CALORIC.md','output/graduate-lithium-caloric-20261130/results.csv']
    report={'status':'PASS' if passed else 'FAIL','maximums':maxima,'budgets':budgets,'rejected_inputs':rejected,
            'junction_observation':(OUT/'junction.log').read_text().strip(),
            'source_table_url':'https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=FFFF&Table=on&Type=JANAFL',
            'scope':'Liquid bulk caloric data and a declared ideal atomic gas approximation; no measured thin-film or isotope correction.',
            'sha256':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k!='sha256'},indent=2))
    assert passed,'Declared caloric checks failed.'


if __name__=='__main__':
    audit()

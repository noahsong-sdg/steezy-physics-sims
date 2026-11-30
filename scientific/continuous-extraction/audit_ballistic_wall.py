"""Independent quadrature of collisionless cylinder survival and energy."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
from scipy.integrate import quad
from scipy.special import erf

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-ballistic-wall-20261130'
HEADER='aspect_ratio,time_scaled,midpoints,survival,surviving_energy_per_initial_kt,maxwellian_survival'.split(',')
ASPECTS=(1.,20/3)
TIMES=(0.,.01,.1,.5,1.,2.,5.,10.,100.)
EXPECTED=set(itertools.product(ASPECTS,TIMES,(128,512,2048)))


def load(path):
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Ballistic schema mismatch.')
        rows={}
        for item in reader:
            row={k:float(item[k]) for k in HEADER}
            key=tuple(row[k] for k in HEADER[:3])
            if any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Nonfinite ballistic field.')
            if key not in EXPECTED or key in rows:
                raise ValueError('Duplicate or undeclared ballistic case.')
            rows[key]=row
    if set(rows)!=EXPECTED:
        raise ValueError('Incomplete ballistic campaign.')
    return rows


def reference(q,ell):
    if q==0:
        return 1.,1.5
    limit=2/q
    def integrand(u,power):
        d=q*u
        overlap=(2*math.acos(d/2)-d*math.sqrt(4-d*d)/2)/math.pi
        return u**power*math.exp(-u*u/2)*overlap
    splits=[x for x in (1.,2.,4.,8.,12.) if x<limit]
    sr=quad(integrand,0,limit,args=(1,),points=splits,epsabs=1e-12,epsrel=1e-12)[0]
    mr=quad(integrand,0,limit,args=(3,),points=splits,epsabs=1e-12,epsrel=1e-12)[0]
    a=ell/q;c=math.sqrt(2/math.pi)
    correction=c/a*(-math.expm1(-a*a/2))
    sz=erf(a/math.sqrt(2))-correction
    mz=erf(a/math.sqrt(2))-2*correction
    return sr*sz,(mr*sz+sr*mz)/2


def audit():
    rows=load(OUT/'results.csv')
    maximums={'independent_survival':0.,'independent_energy':0.,'refinement_survival':0.,'refinement_energy':0.}
    comparisons=[]
    for ell in ASPECTS:
        for n in (128,512,2048):
            previous=(1.,1.5)
            for q in TIMES:
                row=rows[(ell,q,n)]
                s,e=row['survival'],row['surviving_energy_per_initial_kt']
                assert -1e-4<=s<=1+1e-4 and -1e-4<=e<=1.5+1e-4
                assert s<=previous[0]+1e-4 and e<=previous[1]+1e-4
                if q==0:
                    assert (s,e)==(1.,1.5)
                previous=s,e
        for q in TIMES:
            s,e=reference(q,ell);fine=rows[(ell,q,2048)];coarse=rows[(ell,q,512)]
            maximums['independent_survival']=max(maximums['independent_survival'],abs(fine['survival']-s))
            maximums['independent_energy']=max(maximums['independent_energy'],abs(fine['surviving_energy_per_initial_kt']-e))
            maximums['refinement_survival']=max(maximums['refinement_survival'],abs(fine['survival']-coarse['survival']))
            maximums['refinement_energy']=max(maximums['refinement_energy'],abs(fine['surviving_energy_per_initial_kt']-coarse['surviving_energy_per_initial_kt']))
            box=math.exp(-(2+2/ell)*q/math.sqrt(2*math.pi))
            assert abs(fine['maxwellian_survival']-box)<=1e-14
            comparisons.append({'aspect_ratio':ell,'time_scaled':q,'ballistic_survival':s,'maxwellian_survival':box,'survivor_mean_energy_kt':e/s,
                                'relative_survival_error_diagnostic':abs(fine['survival']/s-1),
                                'relative_energy_error_diagnostic':abs(fine['surviving_energy_per_initial_kt']/e-1)})
    lines=(OUT/'results.csv').read_text().splitlines();bad=lines[1].split(',');bad[3]='nan'
    rejected=[]
    with tempfile.TemporaryDirectory() as directory:
        for name,content in {'duplicate':lines+[lines[1]],'missing':lines[:-1],'stale_schema':['time,atoms','1,1'],
                             'nonfinite':[lines[0],','.join(bad),*lines[2:]]}.items():
            path=Path(directory)/name;path.write_text('\n'.join(content)+'\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    budgets={k:1e-4 for k in maximums};passed=all(maximums[k]<budgets[k] for k in maximums)
    paths=['scientific/continuous-extraction/ballistic_wall.rs','scientific/continuous-extraction/audit_ballistic_wall.py','docs/requirements/studies/S-01-BALLISTIC-WALL.md','output/graduate-ballistic-wall-20261130/results.csv']
    report={'status':'PASS' if passed else 'FAIL','rows':len(rows),'maximums':maximums,'budgets':budgets,'rejected_inputs':rejected,
            'comparisons':comparisons,'scope':'Collisionless, force-free, fully absorbing cylinder limit; no emission, collisions, plasma drive, phase heat, or physical surface admission.',
            'sha256':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k not in ('sha256','comparisons')},indent=2))
    assert passed,'Declared ballistic reference checks failed.'


if __name__=='__main__':
    audit()

"""Independent Maxwellian flux moments and conditional wall-power checks."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
from scipy.integrate import quad
from scipy.optimize import brentq

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-end-loss-20261130'
HEADER=('current_multiplier,te_ev,mass_u,ion_fraction,edge_ratio,current_a,ohmic_w,'
        'bohm_speed_m_s,sheath_drop_v,ion_loss_rate_s,ion_lifetime_s,birth_w,electron_removed_w,'
        'ion_entrance_w,total_wall_w,required_lifetime_s,max_edge_ratio,one_second_charge_electron_w').split(',')
EXPECTED=set(itertools.product((1.,64.),(1.,5.,20.),(6.,7.),(.005,.01,.02),(1e-4,1e-3,1e-2,1.)))
E=1.602176634e-19
ME=9.1093837139e-31
U=1.66053906892e-27


def load(path):
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Stale end-loss schema.')
        for item in reader:
            if None in item or any(v is None for v in item.values()):
                raise ValueError('Invalid end-loss row width.')
            row={k:float(v) for k,v in item.items()}
            key=tuple(row[k] for k in HEADER[:5])
            if key not in EXPECTED or key in rows or any(not math.isfinite(v) or v<=0 for v in row.values()):
                raise ValueError('Invalid or duplicate end-loss row.')
            rows[key]=row
    if set(rows)!=EXPECTED:
        raise ValueError('Incomplete end-loss campaign.')
    return rows


def moments(te,mass,tolerance):
    cs=math.sqrt(E*te/(mass*U))
    scale=math.sqrt(2*E*te/ME)/math.sqrt(math.pi)
    def integral(drop,energy=False):
        lower=math.sqrt(drop/te)
        return quad(lambda u:u*math.exp(-u*u)*(te*(u*u+1) if energy else 1),
                    lower,math.inf,epsabs=tolerance*.01,epsrel=tolerance)[0]
    drop=brentq(lambda phi:math.log(scale*integral(phi)/cs),0,20*te,xtol=1e-12,rtol=1e-14)
    flux=scale*integral(drop)
    removed=integral(drop,True)/integral(drop)
    return cs,drop,flux,removed


def audit():
    rows=load(OUT/'end-loss.csv')
    maximum=reference_difference=0.
    failures=[]
    summaries=[]
    for te,mass in itertools.product((1.,5.,20.),(6.,7.)):
        coarse=moments(te,mass,1e-10)
        cs,drop,flux,removed=moments(te,mass,1e-12)
        reference_difference=max(reference_difference,max(abs(a/b-1) for a,b in zip(coarse,(cs,drop,flux,removed))))
        if abs(flux/cs-1)>=1e-10:
            failures.append([te,mass,'floating_flux_balance'])
        for multiplier,fraction,edge in itertools.product((1.,64.),(.005,.01,.02),(1e-4,1e-3,1e-2,1.)):
            row=rows[multiplier,te,mass,fraction,edge]
            n0=10*math.pi*.12**2*.8/(1.380649e-23*500)
            ni=n0*fraction/(1-fraction)
            loss=ni*edge*flux*2/.8
            moment=(.0759*6+.9241*7)*U*.12**2/2
            torque=2*moment*8500*n0*multiplier
            current=torque/(.5*(.12**2-.036**2)/2)
            power=current*current*math.log(1/.3)/(2*math.pi*.8)
            floor=E*ni*(5.391719+removed)
            lifetime=floor/power
            expected=dict(current_a=current,ohmic_w=power,bohm_speed_m_s=cs,sheath_drop_v=drop,
                          ion_loss_rate_s=loss,ion_lifetime_s=ni/loss,birth_w=E*loss*5.391719,
                          electron_removed_w=E*loss*removed,ion_entrance_w=E*loss*te/2,
                          total_wall_w=E*loss*(5.391719+2*te+te/2+drop),
                          required_lifetime_s=lifetime,max_edge_ratio=.8/(2*cs*lifetime),
                          one_second_charge_electron_w=floor)
            for name,value in expected.items():
                error=abs(row[name]/value-1)
                maximum=max(maximum,error)
                if error>=1e-10:
                    failures.append([*list(row[k] for k in HEADER[:5]),name,error])
        for fraction in (.005,.01,.02):
            r=rows[64.,te,mass,fraction,1e-4]
            summaries.append(dict(te_ev=te,mass_u=mass,ion_fraction=fraction,
                                  required_lifetime_s=r['required_lifetime_s'],max_edge_ratio=r['max_edge_ratio'],
                                  one_second_w=r['one_second_charge_electron_w'],ohmic_w=r['ohmic_w']))
    paths=[Path(__file__),ROOT/'scientific/continuous-extraction/end_loss.rs',
           ROOT/'docs/requirements/studies/S-01-END-LOSS.md',OUT/'end-loss.csv',OUT/'end-loss']
    result=dict(status='END_LOSS_NUMERICAL_PASS' if not failures else 'END_LOSS_NUMERICAL_FAIL',rows=len(rows),
                max_relative_error=maximum,reference_tolerance_difference=reference_difference,failures=failures,
                not_excluded=sum(r['birth_w']+r['electron_removed_w']<=r['ohmic_w'] for r in rows.values()),
                reference_fraction_one_second_passes=sum(r['one_second_w']<=r['ohmic_w'] for r in summaries if r['ion_fraction']==.01),
                reference_fraction_one_second_tests=6,summaries=summaries,qualified=False,app_integration_allowed=False,
                sha256={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    if reference_difference>=1e-10:
        raise ValueError('Independent quadrature tolerance check failed.')
    (OUT/'evidence.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k not in ('summaries','sha256','failures')},indent=2))
    if failures:
        raise SystemExit('End-loss comparison failed; preserve the evidence.')


if __name__=='__main__':
    audit()

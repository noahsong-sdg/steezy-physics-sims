"""Trace required mechanical power without copying an old product trajectory."""
import json
import math
from pathlib import Path
from audit_stationary_compatibility import ROOT,N0,V,U,I0,sha,audit


def ports(case,row,neutral_omega=0.,charge_scale=1.):
    if not math.isfinite(neutral_omega) or neutral_omega<0 or not math.isfinite(charge_scale) or not 0<charge_scale<=1:
        raise ValueError('Use nonnegative neutral speed and a positive charge-ceiling fraction at most one.')
    multiplier,_,_,mass,_=case
    f=row['ion_fraction_ceiling']
    ni=N0*V*f/(1-f)*charge_scale
    gamma=ni*mass*U*.12**2/2*1e4
    torque=multiplier*I0*.5*(.12**2-(.3*.12)**2)/2
    slip=torque/gamma
    heat=gamma*slip**2
    neutral_work=torque*neutral_omega
    ion_work=torque*(neutral_omega+slip)
    residual=abs(ion_work-neutral_work-heat)/max(ion_work,heat)
    if residual>=1e-12:
        raise ValueError('Mechanical power identity failed.')
    return dict(torque_nm=torque,ion_slip_rad_s=slip,slip_heat_w=heat,
                neutral_work_w=neutral_work,ion_work_w=ion_work,mechanical_residual=residual,
                conditional_external_minimum_w=row['ohmic_w']+heat,
                minimum_to_ohmic_ratio=1+heat/row['ohmic_w'],
                slip_rim_speed_over_c=slip*.12/299792458.,
                subluminal_slip=slip*.12<299792458.)


def evaluate(folder):
    folder=Path(folder)
    parent=audit(folder)
    saved=json.loads((folder/'audit.json').read_text())
    if json.dumps(parent,sort_keys=True)!=json.dumps(saved,sort_keys=True):
        raise ValueError('The retained stationary audit differs.')
    rows=[]
    for row in parent['finest']:
        case=row['case']
        cold=ports(case,row)
        rotating=ports(case,row,8500.)
        rows.append(dict(case=case,**cold,rotating_identity_residual=rotating['mechanical_residual']))
    return dict(kind='conditional-stationary-power-ports',rows=rows,qualified=False,app_integration_allowed=False,
                sha256={str(p.relative_to(ROOT)):sha(p) for p in
                        (Path(__file__),folder/'run.json',folder/'audit.json',ROOT/'docs/requirements/studies/S-01-STATIONARY-POWER-PORTS.md')})


if __name__=='__main__':
    import sys
    folder=Path(sys.argv[1]).resolve()
    result=evaluate(folder)
    with (folder/'power-ports.json').open('x') as stream:
        json.dump(result,stream,indent=2);stream.write('\n')
    print(json.dumps(dict(rows=len(result['rows']),minimum_slip_w=min(r['slip_heat_w'] for r in result['rows']),
        maximum_slip_w=max(r['slip_heat_w'] for r in result['rows']),
        superluminal_slip_cases=sum(not r['subluminal_slip'] for r in result['rows'])),indent=2))

"""Independent noninverted three-level radiation reference; synthetic data only."""
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
from numpy.polynomial.legendre import leggauss
from scipy.optimize import least_squares
from scipy.special import expn
from check_two_level_transfer import independent_operator

WEIGHTS=np.array([1.,3.,5.])
ENERGIES=np.array([0.,1.,3.])
LINES=[(1,0,1.),(2,0,.2),(2,1,.8)]


def reference_depths(tau):
    factors=[a*(WEIGHTS[u]/WEIGHTS[l])/(ENERGIES[u]-ENERGIES[l])**3 for u,l,a in LINES]
    return tau*np.array(factors)/factors[0]


def populations(log_gaps):
    gaps=np.exp(np.asarray(log_gaps).reshape(-1,2))
    weights=np.column_stack([np.ones(len(gaps)),np.exp(-gaps[:,0]),np.exp(-gaps.sum(axis=1))])*WEIGHTS
    p=weights/weights.sum(axis=1)[:,None]
    if not np.isfinite(p).all() or np.any(p<=0):
        raise ValueError('Nonrepresentable trial populations')
    return p


def grey_boundary_weights(depths):
    edges=np.r_[0,np.cumsum(depths)]
    remaining=edges[-1]-edges[1:]
    return (expn(3,edges[:-1])-expn(3,edges[1:]),
            expn(3,remaining)-expn(3,remaining+depths))


def boundary_weights(depths):
    left=np.zeros(len(depths));right=left.copy()
    x,w=leggauss(128);x=(x+1)*4;w=w*4
    for offset,weight in zip(x,w):
        before,after=grey_boundary_weights(np.exp(-offset*offset)*depths)
        left+=weight/np.sqrt(np.pi)*before
        right+=weight/np.sqrt(np.pi)*after
    return left,right


def collision_edges(theta,q):
    edges=np.zeros((3,3))
    for u,l,_ in LINES:
        edges[u,l]=q
        edges[l,u]=q*WEIGHTS[u]/WEIGHTS[l]*np.exp(-theta*(ENERGIES[u]-ENERGIES[l]))
    return edges


def radiation_state(p,widths,line_depths):
    states=[]
    for (u,l,a),tau_line in zip(LINES,line_depths):
        ratio=WEIGHTS[u]/WEIGHTS[l]
        opacity=p[:,l]-p[:,u]/ratio
        if np.any(opacity<=0):
            raise ValueError('Nonpositive trial opacity')
        source=p[:,u]/(ratio*opacity)
        depths=tau_line*widths*opacity
        intensity=independent_operator(depths)@source
        states.append(dict(upper=u,lower=l,a=a,ratio=ratio,tau=tau_line,opacity=opacity,source=source,depths=depths,intensity=intensity))
    return states


def solve_case(tau,theta,q,initial_log_gaps=None):
    u=np.linspace(0,1,9);distance=2*np.minimum(u,1-u)
    left=np.expm1(distance*np.log1p(tau/2))/tau
    widths=np.diff(np.where(u<=.5,left,1-left))
    collision=collision_edges(theta,q)
    depths=reference_depths(tau)
    def equation(log_gaps):
        p=populations(log_gaps)
        edges=np.broadcast_to(collision,(8,3,3)).copy()
        for state in radiation_state(p,widths,depths):
            u,l,a,r,j=(state[k] for k in ('upper','lower','a','ratio','intensity'))
            edges[:,l,u]+=r*a*j
            edges[:,u,l]+=a*(1+j)
        inflow=np.einsum('bi,bij->bj',p,edges)
        outflow=p*edges.sum(axis=2)
        return ((inflow-outflow)/(inflow+outflow))[:,1:].ravel()
    initial=(np.tile(np.log(theta*np.diff(ENERGIES)),8) if initial_log_gaps is None
             else np.asarray(initial_log_gaps,dtype=float).copy())
    solution=least_squares(equation,initial,bounds=(-10.,5.),jac='3-point',max_nfev=1000,ftol=1e-13,xtol=1e-13,gtol=1e-13)
    bound_distance=float(min(np.min(solution.x+10),np.min(5-solution.x)))
    residual=float(max(abs(equation(solution.x))))
    p=populations(solution.x)
    states=radiation_state(p,widths,depths)
    collisional=0.;net_radiation=0.;escaped=0.;line_results=[]
    for state in states:
        u,l,a,r,j=(state[k] for k in ('upper','lower','a','ratio','intensity'))
        gap=ENERGIES[u]-ENERGIES[l]
        collisional+=gap*float(widths@(collision[l,u]*p[:,l]-collision[u,l]*p[:,u]))
        radiative=gap*a*float(widths@(p[:,u]*(1+j)-r*p[:,l]*j))
        net_radiation+=radiative
        left,right=boundary_weights(state['depths'])
        line_left=gap*a*r/state['tau']*float(left@state['source'])
        line_right=gap*a*r/state['tau']*float(right@state['source'])
        escaped+=line_left+line_right
        line_results.append(dict(upper=u,lower=l,depth=state['tau'],source=state['source'].tolist(),intensity=j.tolist(),opacity=state['opacity'].tolist(),leftPower=line_left,rightPower=line_right,netRadiativePower=radiative))
    denominator=max(abs(escaped),abs(collisional),abs(net_radiation))
    if denominator<=0:
        raise ValueError('No representable energy exchange')
    collision_error=abs(escaped-collisional)/denominator
    radiation_error=abs(escaped-net_radiation)/denominator
    normalization=float(max(abs(p.sum(axis=1)-1)))
    return dict(tau=tau,theta=theta,q=q,rootSuccess=bool(solution.success),rootMessage=str(solution.message),residual=residual,
                logGaps=solution.x.tolist(),boundDistance=bound_distance,normalizationError=normalization,minimumPopulation=float(p.min()),physicalFractions=widths.tolist(),populations=p.tolist(),lines=line_results,
                collisionPower=collisional,netRadiativePower=net_radiation,escapedPower=escaped,collisionEnergyError=collision_error,radiationEnergyError=radiation_error,
                passed=bool(solution.success and bound_distance>1e-4 and residual<=1e-10 and normalization<=1e-12 and collision_error<=1e-7 and radiation_error<=1e-7))


if __name__=='__main__':
    output,raw=map(Path,sys.argv[1:])
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh raw directory')
    rows=[]
    for theta in (1.,5.):
        for q in (.001,.1):
            for tau in (.01,1.,1e3,1e5):
                try:
                    result=solve_case(tau,theta,q)
                except (ValueError,FloatingPointError,OverflowError) as error:
                    result=dict(tau=tau,theta=theta,q=q,passed=False,error=str(error))
                (raw/f'case-{tau}-{theta}-{q}.json').write_text(json.dumps(result,indent=2)+'\n')
                row={k:v for k,v in result.items() if k not in ('physicalFractions','populations','lines','logGaps')}
                rows.append(row);print(json.dumps(row),flush=True)
    manifest={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    summary=dict(caseCount=len(rows),passingCases=sum(r['passed'] for r in rows),cases=rows,rawManifestSHA256=hashlib.sha256((raw/'manifest.json').read_bytes()).hexdigest(),scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),operatorSHA256=hashlib.sha256(Path(__file__).with_name('check_two_level_transfer.py').read_bytes()).hexdigest(),nativeAgreementEstablished=False,spatialResolutionEstablished=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if all(r['passed'] for r in rows) else 1)

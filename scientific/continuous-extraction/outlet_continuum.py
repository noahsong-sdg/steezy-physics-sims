"""Separate-domain continuum solution with exact removal-interface conditions."""
import numpy as np
from scipy.integrate import solve_bvp, quad

def continuum(tau,width,points,tolerance,omega=8500.,masses=(6,7),wall_tau=0.):
    if tau not in (.05,.5,5.) or width not in (.125,.25,.5):
        raise ValueError('Use a declared residence parameter and region width.')
    if not np.isfinite(wall_tau) or wall_tau<0:raise ValueError('Invalid wall capture strength.')
    kappa=wall_tau/tau
    edges=np.array([0,.5,1] if width==.5 else [0,width,1-width,1])
    lengths=np.diff(edges);domains=len(lengths);a=4*.02/.12**2
    sinks=np.array([1/(2*width*tau) if j in (0,domains-1) else 0 for j in range(domains)])
    rates=[];inventories=[];balance=[];residuals=[];nodes=[];wall_rates=[]
    for mass,fraction in zip(masses,(.0759,.9241)):
        beta=mass*1.66053906892e-27*omega**2*.12**2/(2*1.380649e-23*500)
        def derivative(t,state):
            out=np.zeros_like(state)
            for j,length in enumerate(lengths):
                density,flux=state[2*j:2*j+2]
                out[2*j]=length*beta*density
                if j:out[2*j]-=length*flux/(a*(edges[j]+length*t))
                out[2*j+1]=length*(fraction/tau-sinks[j]*density)
            return out
        def boundary(left,right):
            return np.concatenate(([left[1],right[-1]-kappa*right[-2]],
                *[right[2*j:2*j+2]-left[2*j+2:2*j+4] for j in range(domains-1)]))
        singular=np.zeros((2*domains,2*domains));singular[0,1]=-1/a
        initial=np.zeros((2*domains,points));initial[::2]=fraction
        result=solve_bvp(derivative,boundary,np.linspace(0,1,points),initial,
                         S=singular,tol=tolerance,max_nodes=20000)
        if not result.success:raise ValueError(result.message)
        if np.min(result.sol(np.linspace(0,1,4097))[::2])<0:raise ValueError('Negative continuum density.')
        amounts=[length*quad(lambda t:result.sol(t)[2*j],0,1,epsabs=1e-12,epsrel=1e-11)[0]
                 for j,length in enumerate(lengths)]
        rates.append(sinks[0]*amounts[0]);inventories.append(sum(amounts))
        wall_rate=kappa*result.sol(1)[-2];wall_rates.append(wall_rate)
        balance.append(abs((np.dot(sinks,amounts)+wall_rate)*tau/fraction-1))
        residuals.append(float(np.max(np.abs(boundary(result.sol(0),result.sol(1))))))
        nodes.append(len(result.x))
    values=np.array([rates[0]/sum(rates),rates[0]*tau/.0759,sum(rates),sum(inventories)])
    if not np.isfinite(values).all():raise ValueError('Nonfinite continuum observable.')
    return values,{'species_balance':max(balance),'boundary_residual':max(residuals),'nodes':nodes,
                   'wall_fraction':sum(wall_rates)*tau,'wall_light_fraction':wall_rates[0]*tau/.0759}

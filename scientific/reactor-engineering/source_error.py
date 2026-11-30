"""Maximum-principle bound for changed forcing on the same thermal grid."""
import numpy as np
from thermal import grids


def temperature_bound(reference,changed,case):
    if reference['config']!=changed['config']:
        ignored={'relativeTolerance','absoluteTolerance','maxStepS'}
        a={k:v for k,v in reference['config'].items() if k not in ignored}
        b={k:v for k,v in changed['config'].items() if k not in ignored}
        if a!=b:raise ValueError('The forcing bound needs the same material state and thermal grid.')
    if reference['source']!=changed['source']:
        raise ValueError('The forcing comparison needs the same beam.')
    times=np.array([h['timeS'] for h in reference['history']])
    if times.tolist()!=[h['timeS'] for h in changed['history']] or len(times)<2 or times[0]!=0 or not np.all(np.isfinite(times)) or not np.all(np.diff(times)>0):
        raise ValueError('The forcing bound needs identical increasing source times.')
    _,z,rings,_,capacity,weights=grids(reference,case)
    cells=rings[:,None]*np.diff(z)[None,:]*capacity[None,:]
    if not np.all(np.isfinite(cells)) or not np.all(cells>0):
        raise ValueError('The forcing bound needs finite positive heat capacities.')
    a=np.array([h['cellDepositedPowerW'] for h in reference['history']])
    b=np.array([h['cellDepositedPowerW'] for h in changed['history']])
    if a.shape!=b.shape or a.shape!=(len(times),len(z)-1) or not np.all(np.isfinite(a)) or not np.all(np.isfinite(b)) or np.any(a<0) or np.any(b<0):
        raise ValueError('Supply finite nonnegative depth powers on the same grid.')
    # A uniform temperature barrier bounds every cell under the positive implicit operator.
    rate=np.max(np.abs(a[:-1]-b[:-1])/(np.diff(z)*capacity),axis=1)*np.max(weights/rings)
    return dict(maximumTemperatureDifferenceBoundK=float(np.dot(np.diff(times),rate)),
                integratedAbsolutePowerDifferenceJ=float(np.dot(np.diff(times),np.sum(np.abs(a[:-1]-b[:-1]),axis=1))),
                scope='Same fixed thermal coefficients, grid, initial state, and inlet. Left-held forcing and identical implicit thermal steps. No nonlinear feedback or continuous-source interpolation claim.')

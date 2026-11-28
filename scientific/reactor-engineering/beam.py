"""Paraxial round-beam envelope with prescribed focusing and gas attenuation.

The envelope uses a uniform KV edge radius and unnormalized edge emittance.
Charge-exchanged energy is not silently assigned to wall heating.
"""
import math
import numpy as np
from scipy.integrate import solve_ivp

E=1.602176634e-19
M=2*1.66053906660e-27
EPS0=8.8541878128e-12
C=299792458
KB=1.380649e-23


def envelope(source,c):
    positive=['lengthM','radiusM','apertureM','gasK']
    if any(not math.isfinite(c[k]) or c[k]<=0 for k in positive):
        raise ValueError('Supply positive finite beamline dimensions and gas temperature.')
    for k in ['emittanceMrad','gasPressurePa','chargeExchangeM2','magneticT']:
        if not math.isfinite(c[k]) or c[k]<0: raise ValueError('Beamline coefficients must be nonnegative and finite.')
    if (not math.isfinite(c['slopeRad']) or not math.isfinite(c['neutralization']) or not 0<=c['neutralization']<=1
            or not math.isfinite(source['beamEnergyKeV']) or source['beamEnergyKeV']<=0
            or not math.isfinite(source['beamCurrentA']) or source['beamCurrentA']<0):
        raise ValueError('Supply a valid D+ source, slope and neutralization fraction.')
    energy=source['beamEnergyKeV']*1000*E
    gamma=1+energy/(M*C*C)
    beta=math.sqrt(1-1/gamma**2)
    velocity=beta*C
    alfven=4*math.pi*EPS0*M*C**3/E
    attenuation=c['gasPressurePa']/(KB*c['gasK'])*c['chargeExchangeM2']
    focusing=(E*c['magneticT']/(2*gamma*M*velocity))**2
    def rhs(z,state):
        radius,slope=state
        if radius<=0: raise ValueError('The envelope reaches a nonphysical radius.')
        current=source['beamCurrentA']*math.exp(-attenuation*z)
        perveance=2*current/(alfven*beta**3*gamma**3)*(1-c['neutralization'])
        return [slope,-focusing*radius+c['emittanceMrad']**2/radius**3+perveance/radius]
    def aperture(z,state): return c['apertureM']-state[0]
    aperture.terminal=True;aperture.direction=-1
    if c['radiusM']>=c['apertureM']: raise ValueError('Initial beam envelope intersects the aperture.')
    z=np.linspace(0,c['lengthM'],129)
    solution=solve_ivp(rhs,(0,c['lengthM']),[c['radiusM'],c['slopeRad']],t_eval=z,
                       rtol=1e-9,atol=1e-12,events=aperture,max_step=c['lengthM']/128)
    if not solution.success: raise ValueError('Beam envelope integration failed.')
    hit=bool(len(solution.t_events[0]))
    travelled=float(solution.t_events[0][0] if hit else c['lengthM'])
    current=source['beamCurrentA']*math.exp(-attenuation*travelled)
    return dict(qualified=False,model='paraxial-KV-D+-envelope',zM=solution.t.tolist(),radiusM=solution.y[0].tolist(),
                reachedTarget=not hit,apertureContactM=travelled if hit else None,
                targetRadiusM=None if hit else float(solution.y[0,-1]),chargedCurrentA=current,
                chargeExchangedCurrentEquivalentA=source['beamCurrentA']-current,
                chargeExchangedPowerW=(source['beamCurrentA']-current)*source['beamEnergyKeV']*1000,
                scope='Prescribed uniform solenoid and gas; edge emittance; paraxial round beam. Stops at aperture contact. No source plasma, molecular ions, halo, scattering, sheath or neutral-product tracking.')

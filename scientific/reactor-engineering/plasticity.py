"""Verified material-point J2 law; not a nonlinear structural equilibrium solver.

Stress order is rr, zz, hoop, rz; strain uses engineering shear gamma_rz.
Yield data must describe the chosen material condition. No extrapolation.
"""
import numpy as np
from stress import elasticity


def yield_strength(table, temperature):
    data=np.asarray(table,dtype=float)
    if (data.ndim!=2 or data.shape[1]!=2 or len(data)<2 or not np.all(np.isfinite(data))
            or np.any(data<=0) or not np.all(np.diff(data[:,0])>0)):
        raise ValueError('Supply increasing positive temperature/yield pairs.')
    if not np.isfinite(temperature) or not data[0,0]<=temperature<=data[-1,0]:
        raise ValueError('Temperature lies outside the supplied yield data.')
    return float(np.interp(temperature,data[:,0],data[:,1]))


def update(material, stress, plastic_strain, strain_increment, delta_temperature, temperature):
    """Backward-Euler radial return with isotropic linear hardening.

    Return a fresh state. Prescribed strain is an input, not a solved target field.
    Hardening energy is stored, not automatically converted to heat.
    """
    tensor,alpha=elasticity(material)
    old=np.asarray(stress,dtype=float);increment=np.asarray(strain_increment,dtype=float)
    hardening=material['hardeningPa']
    if (old.shape!=(4,) or increment.shape!=(4,) or not np.all(np.isfinite(old))
            or not np.all(np.isfinite(increment)) or not np.isfinite(delta_temperature)
            or not np.isfinite(plastic_strain) or plastic_strain<0
            or not np.isfinite(hardening) or hardening<0):
        raise ValueError('Supply finite four-component states and nonnegative hardening/plastic strain.')
    strength=yield_strength(material['yieldTableKPa'],temperature)
    trial=old+tensor@(increment-alpha*delta_temperature*np.array([1,1,1,0]))
    pressure=float(np.mean(trial[:3]));deviator=trial-np.array([pressure,pressure,pressure,0])
    equivalent=float(np.sqrt(1.5*(deviator[:3]@deviator[:3]+2*deviator[3]**2)))
    shear=tensor[3,3];excess=equivalent-strength-hardening*plastic_strain
    multiplier=max(0,excess)/(3*shear+hardening)
    new=trial.copy()
    if multiplier:
        new=np.array([pressure,pressure,pressure,0])+(1-3*shear*multiplier/equivalent)*deviator
    tangent=tensor.copy()
    if multiplier:
        unit=np.array([1,1,1,0]);bulk=material['youngPa']/(3*(1-2*material['poisson']))
        projector=np.diag([1,1,1,.5])-np.outer(unit,unit)/3
        normal=1.5*deviator/equivalent;beta=1-3*shear*multiplier/equivalent
        tangent=bulk*np.outer(unit,unit)+2*shear*beta*projector
        tangent-=4*shear**2*(1/(3*shear+hardening)-multiplier/equivalent)*np.outer(normal,normal)
    return dict(stressPa=new, equivalentPlasticStrain=plastic_strain+multiplier,
                tangentPa=tangent,
                plasticMultiplier=multiplier,
                hardeningEnergyIncrementJPerM3=.5*hardening*((plastic_strain+multiplier)**2-plastic_strain**2),
                plasticDissipationJPerM3=strength*multiplier,
                qualified=False)

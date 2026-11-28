"""Smooth circular-tube, single-phase scenario closures in SI units."""
import math


def tube_flow(c, mass_flow_kg_s):
    required = ['densityKgM3', 'heatCapacityJKgK', 'viscosityPaS', 'conductivityWMK',
                'diameterM', 'lengthM', 'inletK', 'maximumK', 'pumpEfficiency']
    if any(not math.isfinite(c[k]) or c[k] <= 0 for k in required):
        raise ValueError('Coolant inputs must be positive and finite.')
    if not math.isfinite(mass_flow_kg_s) or mass_flow_kg_s < 0 or c['pumpEfficiency'] > 1:
        raise ValueError('Supply nonnegative mass flow and pump efficiency at most one.')
    if c['maximumK'] <= c['inletK']:
        raise ValueError('The declared single-phase limit must exceed inlet temperature.')
    diameter, length = c['diameterM'], c['lengthM']
    area = math.pi * diameter**2 / 4
    velocity = mass_flow_kg_s / (c['densityKgM3'] * area)
    reynolds = c['densityKgM3'] * velocity * diameter / c['viscosityPaS']
    prandtl = c['heatCapacityJKgK'] * c['viscosityPaS'] / c['conductivityWMK']
    if mass_flow_kg_s == 0:
        return dict(reynolds=0, prandtl=prandtl, velocityMS=0, hWM2K=0,
                    pressureDropPa=0, pumpPowerW=0, regime='adiabatic loss-of-cooling bound')
    if reynolds < 2300:
        friction, nusselt = 64 / reynolds, 4.36
        entrance = max(.05 * reynolds, .05 * reynolds * prandtl) * diameter
        regime = 'fully developed laminar, uniform wall heat flux'
    elif reynolds >= 10000 and reynolds <= 5e6 and .5 <= prandtl <= 200:
        friction = (0.79 * math.log(reynolds) - 1.64)**-2
        nusselt = (friction / 8) * (reynolds - 1000) * prandtl / (
            1 + 12.7 * math.sqrt(friction / 8) * (prandtl**(2/3) - 1))
        entrance, regime = 10 * diameter, 'fully developed turbulent Gnielinski'
    else:
        raise ValueError('Flow lies outside the admitted laminar/turbulent correlation domains.')
    if length < entrance:
        raise ValueError('Tube length does not admit the fully developed flow assumption.')
    pressure_drop = friction * length / diameter * c['densityKgM3'] * velocity**2 / 2
    return dict(reynolds=reynolds, prandtl=prandtl, velocityMS=velocity,
                hWM2K=nusselt*c['conductivityWMK']/diameter, pressureDropPa=pressure_drop,
                pumpPowerW=pressure_drop*mass_flow_kg_s/c['densityKgM3']/c['pumpEfficiency'], regime=regime)

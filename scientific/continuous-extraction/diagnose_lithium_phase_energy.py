"""Compare caloric latent heat with the pressure-fit slope; do not fit either source."""
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-lithium-caloric-20261130'
R = 8.31446261815324
LOW = (32.46972, -2.635975, -6.327128, 4.230359, .005686, -7.117319)
HIGH = (26.00896, 5.632375, -4.013227, .873686, .344150, -4.199690)


def liquid_h(temperature):
    if not 453.69 <= temperature <= 1620.12:
        raise ValueError('Temperature is outside the liquid fit.')
    a, b, c, d, e, f = LOW if temperature < 700 else HIGH
    t = temperature / 1000
    return 1000 * (a*t + b*t*t/2 + c*t**3/3 + d*t**4/4 - e/t + f)


def log_pressure(temperature):
    if not 298.14 <= temperature <= 1599.99:
        raise ValueError('Temperature is outside the pressure fit.')
    return math.log(10) * (4.98831 - 7918.984/(temperature-9.52))


def run():
    rows = []
    for temperature in (500., 574., 700., 800., 1000., 1500.):
        gas_h = 159300 + 2.5*R*(temperature-298.15)
        caloric = gas_h - liquid_h(temperature)
        slope_heat = R*math.log(10)*7918.984*temperature**2/(temperature-9.52)**2
        delta = .01
        numerical = R*temperature**2*(log_pressure(temperature+delta)-log_pressure(temperature-delta))/(2*delta)
        assert abs(numerical/slope_heat-1) < 1e-8
        rows.append({'temperature_k': temperature, 'caloric_latent_heat_j_mol': caloric,
                     'pressure_slope_latent_heat_j_mol': slope_heat,
                     'difference_j_mol': caloric-slope_heat,
                     'relative_difference': caloric/slope_heat-1})
    for invalid in (453., 1621., float('nan')):
        try:
            liquid_h(invalid)
        except ValueError:
            pass
        else:
            raise AssertionError('Invalid liquid temperature accepted.')
    report = {'status': 'DIAGNOSTIC_ONLY', 'rows': rows,
              'derivation': 'Ideal gas and negligible liquid molar volume: latent heat = R T^2 d(ln p_sat)/dT.',
              'scope': 'Bulk liquid Shomate enthalpy versus ideal atomic gas with constant Cp=5R/2. No fit, physical acceptance, or app coupling.',
              'gas_reference_uncertainty_j_mol': 1000,
              'uncertainty_limit': 'This reference uncertainty is not a complete uncertainty budget. Pressure-fit uncertainty and gas model error are not quantified.',
              'source_url': 'https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=FFFF',
              'script_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
    (OUT/'phase-energy-diagnostic.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    run()

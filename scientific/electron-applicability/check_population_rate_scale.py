"""Compare Rust rates with synthetic Maxwellian cross-section integrals."""
import argparse
import hashlib
import json
from pathlib import Path
import platform
import subprocess

import numpy as np
import scipy
from scipy.constants import Boltzmann as KB, c, h, m_e, physical_constants
from scipy.integrate import quad

A0 = physical_constants['Bohr radius'][0]
RY = physical_constants['Rydberg constant times hc in J'][0]
COEFFICIENT = np.sqrt(8 / (np.pi * m_e)) * np.pi * A0**2 * RY / np.sqrt(KB)


def integrate_rate(temperature, weight, strength, threshold):
    """Integrate speed times cross section times Maxwellian energy density."""
    thermal = KB * temperature
    lower = threshold / thermal

    def integrand(x):
        energy = thermal * x
        sigma = np.pi * A0**2 * RY * strength / (weight * energy)
        speed = np.sqrt(2 * energy / m_e)
        density_dx = 2 / np.sqrt(np.pi) * np.sqrt(x) * np.exp(-x)
        return sigma * speed * density_dx

    value, error = quad(integrand, lower, np.inf, epsabs=0, epsrel=1e-12)
    if value <= 0 or error / value > 1e-10:
        raise ValueError('Unresolved Maxwellian integral.')
    return value


def relative_error(value, reference):
    return abs(value - reference) / abs(reference)


def campaign(executable):
    gap = h * c * 100 * 10000
    cases = []
    for temperature in (3000., 10000., 100000.):
        for strength in (1., 3.):
            up = integrate_rate(temperature, 2, strength, gap)
            down = integrate_rate(temperature, 6, strength, 0)
            analytic_up = COEFFICIENT * strength / (2 * np.sqrt(temperature)) * np.exp(-gap/(KB*temperature))
            analytic_down = COEFFICIENT * strength / (6 * np.sqrt(temperature))
            payload = f'T {temperature}\nL 0 2 0\nL 1 6 10000\nC 1 0 {strength}\n'
            result = subprocess.run([str(executable)], input=payload, text=True, capture_output=True, check=True)
            scale = float(result.stdout.splitlines()[1].split(',')[0])
            row = dict(temperature_k=temperature, strength=strength,
                       upward_integral_m3_s=up, downward_integral_m3_s=down, rust_scale_m3_s=scale,
                       upward_relative_error=relative_error(up, analytic_up),
                       downward_relative_error=relative_error(down, analytic_down),
                       rust_relative_error=relative_error(scale, max(up, down)))
            row['passed'] = bool(row['upward_relative_error'] <= 1e-10 and row['downward_relative_error'] <= 1e-10
                                 and row['rust_relative_error'] <= 5e-5)
            cases.append(row)
    # The controls retain the original reference and acceptance budgets.
    t = 10000.
    correct_up = integrate_rate(t, 2, 1, gap)
    correct_down = integrate_rate(t, 6, 1, 0)
    controls = dict(missing_volume_conversion=relative_error(correct_down*1e6, correct_down) > 5e-5,
                    altered_energy_units=relative_error(integrate_rate(t, 2, 1, gap*100), correct_up) > 1e-10,
                    exchanged_weight=relative_error(integrate_rate(t, 2, 1, 0), correct_down) > 1e-10)
    return dict(passed=all(row['passed'] for row in cases) and all(controls.values()), cases=cases,
                failure_controls=controls, fundamental_coefficient_m3_k_sqrt_s=float(COEFFICIENT),
                rounded_coefficient_relative_error=float(relative_error(8.629e-12, COEFFICIENT)),
                versions=dict(python=platform.python_version(), numpy=np.__version__, scipy=scipy.__version__),
                physical_validation=False, app_integration_allowed=False,
                executable_sha256=hashlib.sha256(executable.read_bytes()).hexdigest(),
                script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    result = campaign(args.executable.resolve())
    args.output.write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps(dict(passed=result['passed'], cases=len(result['cases']),
                         failure_controls=result['failure_controls'],
                         rounded_coefficient_relative_error=result['rounded_coefficient_relative_error']), indent=2))
    raise SystemExit(0 if result['passed'] else 1)

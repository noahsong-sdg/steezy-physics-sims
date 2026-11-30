"""Independent open neutral energy and species evolution."""
import csv
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy.integrate import solve_ivp

root = Path('output/graduate-open-thermal-20261129')
rows = [{key: float(value) for key, value in row.items()}
        for row in csv.DictReader((root/'results.csv').open())]
lookup = {(r['tau_s'], r['heater_factor'], int(r['cells']), int(r['steps'])): r for r in rows}
assert len(rows) == len(lookup) == 30
assert all(np.isfinite(v) for r in rows for v in r.values())
for key in ['species_error', 'momentum_error', 'energy_error']:
    assert max(r[key] for r in rows) < 1e-10, (key, max(r[key] for r in rows))
keys = ['temperature_k', 'omega_rad_s', 'instant_purity', 'light_recovery', 'product_rate']


def independent(tau, heater, cells, tolerance):
    radius2, kb, unit, x = .0144, 1.380649e-23, 1.66053906892e-27, .0759
    masses = np.array([6., 7.])*unit
    weights = radius2*(np.arange(cells)+.5)/cells
    feed = np.array([x, 1-x])/tau
    initial_i = (masses @ np.array([x, 1-x]))*radius2/2
    torque = 2*initial_i*8500
    decay = 2+1/tau
    capacity = 1.5*kb
    energy_scale = capacity*500
    power = heater*capacity*50
    conductance = capacity/2
    faces = np.arange(1, cells)*cells*4*.02/radius2
    initial = np.zeros(2*cells+7)
    initial[:2*cells] = np.repeat([x/cells, (1-x)/cells], cells)
    initial[-3] = 1

    def conditions(time, state):
        populations = state[:2*cells].reshape(2, cells)
        inertia = np.sum(masses[:, None]*weights*populations)
        momentum = torque*(-np.expm1(-decay*time))/decay
        omega = momentum/inertia
        temperature = (state[-3]*energy_scale-.5*inertia*omega**2)/(capacity*populations.sum())
        assert temperature > 0 and np.isfinite(temperature)
        return populations, inertia, omega, temperature

    def rhs(time, state):
        populations, inertia, omega, temperature = conditions(time, state)
        jump = masses*omega**2*radius2/(2*kb*temperature*cells)
        factors = np.ones(2)
        np.divide(jump, -np.expm1(-jump), out=factors, where=jump != 0)
        outward = factors[:, None]*faces
        inward = outward*np.exp(-jump[:, None])
        flux = outward*populations[:, :-1]-inward*populations[:, 1:]
        derivative = feed[:, None]/cells-populations/tau
        derivative[:, :-1] -= flux
        derivative[:, 1:] += flux
        result = np.zeros_like(state)
        result[:2*cells] = derivative.ravel()
        result[2*cells:2*cells+2] = populations[:, :cells//2].sum(axis=1)/tau
        result[2*cells+2:2*cells+4] = populations[:, cells//2:].sum(axis=1)/tau
        cooling = conductance*(temperature-500)
        result[-3] = (torque*omega+capacity*500/tau-state[-3]*energy_scale/tau
                      -2*inertia*omega**2+power-cooling)/energy_scale
        result[-2] = torque*omega/energy_scale
        result[-1] = cooling/energy_scale
        return result

    solution = solve_ivp(rhs, [0, 5*tau], initial, method='BDF', rtol=tolerance, atol=tolerance*1e-3)
    assert solution.success, solution.message
    final = solution.y[:, -1]
    populations, _, omega, temperature = conditions(5*tau, final)
    assert min(populations.ravel()) >= 0
    product = final[2*cells:2*cells+2]
    tails = final[2*cells+2:2*cells+4]
    assert max(abs(populations.sum(axis=1)+product+tails-6*np.array([x, 1-x]))) < 1e-8
    rates = populations[:, :cells//2].sum(axis=1)/tau
    return {'temperature_k': temperature, 'omega_rad_s': omega, 'instant_purity': rates[0]/sum(rates),
            'light_recovery': product[0]/(6*x), 'product_rate': sum(rates),
            'drive_j': final[-2]*energy_scale, 'cooling_j': final[-1]*energy_scale,
            'rhs_evaluations': solution.nfev}


def differences(left, right, names):
    assert all(right[key] != 0 for key in names)
    return {key: abs(left[key]-right[key])/abs(right[key]) for key in names}


checks = []
references = []
for tau in [.05, .5, 5.]:
    for heater in [0., 1.]:
        fine = lookup[tau, heater, 128, 2048]
        for label, other in [('space', lookup[tau, heater, 64, 2048]),
                             ('time', lookup[tau, heater, 128, 1024])]:
            difference = differences(other, fine, keys)
            checks.append({'tau_s': tau, 'heater_factor': heater, 'check': label, 'relative_differences': difference})
            assert max(difference.values()) < .01, checks[-1]
        coarse_reference = independent(tau, heater, 128, 1e-8)
        reference = independent(tau, heater, 128, 1e-10)
        tolerance_error = differences(coarse_reference, reference, keys)
        assert max(tolerance_error.values()) < 1e-5, tolerance_error
        difference = differences(reference, fine, keys)
        assert max(difference.values()) < .01, difference
        assert fine['numerical_fraction'] < .01
        checks.append({'tau_s': tau, 'heater_factor': heater, 'check': 'independent',
                       'relative_differences': difference,
                       'work_heat_differences': differences(reference, fine, ['drive_j', 'cooling_j']),
                       'independent_tolerance_refinement': tolerance_error})
        references.append({'tau_s': tau, 'heater_factor': heater, **reference})
evidence = {'status': 'PASS', 'rows': len(rows), 'checks': checks, 'references': references,
            'max_species_error': max(r['species_error'] for r in rows),
            'max_momentum_error': max(r['momentum_error'] for r in rows),
            'max_energy_error': max(r['energy_error'] for r in rows),
            'finest': [r for r in rows if r['cells'] == 128 and r['steps'] == 2048],
            'source_sha256': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in
                              [Path('scientific/continuous-extraction/thermal.rs'),
                               Path('scientific/continuous-extraction/coupled.rs'),
                               Path('scientific/continuous-extraction/reference.rs'), Path(__file__)]},
            'scope': 'Uniform neutral temperature, prescribed torque, distributed source, uniform removal, assumed wall conductance; not device validation'}
(root/'evidence.json').write_text(json.dumps(evidence, indent=2)+'\n')
print(json.dumps(evidence))

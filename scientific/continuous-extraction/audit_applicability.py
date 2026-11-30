"""Independent bulk and uniform-box diagnostic audit; no device admission."""
import csv
import hashlib
import json
import math
import subprocess
import tempfile
from pathlib import Path

from scipy.integrate import quad, solve_ivp

root = Path('output/graduate-neutral-applicability-20261129')
rows = [{k: float(v) for k, v in row.items()} for row in csv.DictReader((root/'results.csv').open())]
assert len(rows) == 6
assert len({(r['tau_s'], r['heater_factor']) for r in rows}) == 6
assert all(math.isfinite(v) for r in rows for v in r.values())
kb, mass, radius, length = 1.380649e-23, (6*.0759+7*.9241)*1.66053906892e-27, .12, .8
volume = math.pi*radius**2*length
area = 2*math.pi*radius*length+2*math.pi*radius**2
errors = []


def check(actual, expected):
    error = abs(actual/expected-1)
    errors.append(error)
    assert error < 1e-10, (actual, expected, error)


def vapor(t):
    return math.exp(math.log(10)*(9.98831-7918.984/(t-9.52)))


for row in rows:
    t, tau = row['temperature_k'], row['tau_s']
    pressure = t/50
    viscosity = .314*1e-7*t**.863
    conductivity = .1398*1e-3*t**.863
    number = pressure*volume/(kb*t)
    density = number*mass/volume
    normal = math.sqrt(2*kb*t/mass)*quad(lambda x: x*math.exp(-x*x)/math.sqrt(math.pi), 0, math.inf,
                                          epsabs=1e-13, epsrel=1e-13)[0]
    # Reconstruct the viscosity length through mass density rather than mu/p.
    path = viscosity/density*math.sqrt(math.pi*mass/(2*kb*t))
    radial_cv = 1.5*number*kb*radius**2/(conductivity*volume)
    radial_cp = 2.5*number*kb*radius**2/(conductivity*volume)
    axial_cp = radial_cp*(length/radius)**2
    returned = vapor(500)/pressure*math.sqrt(t/500)
    hit = volume/(area*normal)
    threshold = -math.log1p(-.01/(1-returned))*hit/tau
    expected = {'pressure_pa': pressure, 'gas_saturation_pa': vapor(t), 'wall_saturation_pa': vapor(500),
                'gas_supersaturation': pressure/vapor(t), 'wall_arrival_return_ratio': 1/returned,
                'kn_radius': path/radius, 'radial_cv_s': radial_cv, 'radial_cp_s': radial_cp,
                'axial_cp_s': axial_cp, 'radial_cp_over_tau': radial_cp/tau,
                'axial_cp_over_tau': axial_cp/tau, 'box_hit_time_s': hit, 'alpha_one_percent': threshold}
    for key, value in expected.items():
        check(row[key], value)
    # Directly integrate the stated hypothetical box law at its critical coefficient.
    solution = solve_ivp(lambda _, n: -threshold*(n-returned)/hit, [0, tau], [1.], rtol=1e-12, atol=1e-14)
    assert solution.success
    assert abs((1-solution.y[0, -1])-.01) < 1e-11
for row in json.loads((root/'typescript-vapor.json').read_text()):
    t, p = row['temperature'], row['pressure']
    if 298.14 <= t <= 1599.99:
        check(p, vapor(t))
    else:
        assert p is None
# Reject an older campaign schema and a duplicate accepted endpoint explicitly.
rejected = []
old = subprocess.run(['/tmp/neutral-applicability', 'output/graduate-open-momentum-20261129/results.csv'],
                     capture_output=True, text=True)
assert old.returncode != 0 and 'header' in old.stderr
rejected.append('older isothermal campaign schema')
original = Path('output/graduate-open-thermal-20261129/results.csv').read_text().splitlines()
with tempfile.TemporaryDirectory() as temporary:
    path = Path(temporary)/'duplicate.csv'
    mutated = original.copy()
    mutated[-1] = mutated[-6]
    path.write_text('\n'.join(mutated)+'\n')
    duplicate = subprocess.run(['/tmp/neutral-applicability', str(path)], capture_output=True, text=True)
    assert duplicate.returncode != 0 and 'duplicate' in duplicate.stderr
    rejected.append('duplicate finest campaign endpoint')
sources = [Path('scientific/continuous-extraction/applicability.rs'), Path(__file__),
           Path('src/fuel-centrifuge.ts'), Path('scientific/continuous-extraction/export_applicability.ts'),
           Path('output/graduate-open-thermal-20261129/results.csv')]
evidence = {'status': 'PASS', 'cases': len(rows), 'rejected_input_controls': rejected, 'max_formula_relative_error': max(errors),
            'conditional_mapping': '10 Pa at 500 K; fixed inventory; wall 500 K; R 0.12 m; L 0.8 m',
            'ranges': {key: [min(r[key] for r in rows), max(r[key] for r in rows)]
                       for key in ['gas_supersaturation', 'wall_arrival_return_ratio', 'kn_radius',
                                   'radial_cp_over_tau', 'axial_cp_over_tau', 'alpha_one_percent']},
            'source_sha256': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources},
            'scope': 'Formula and conditional bulk screen only; no measured sticking coefficient, wall loss, or device validation'}
(root/'evidence.json').write_text(json.dumps(evidence, indent=2)+'\n')
print(json.dumps(evidence))

"""Direct Gaussian quadrature for local incident and diffuse outward wall moments."""
import csv
from functools import lru_cache
import hashlib
import itertools
import json
import math
from pathlib import Path
import tempfile
from scipy.integrate import quad

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/graduate-wall-moments-20261130'
HEADER = 'gas_k,wall_k,mass_u,density_m3,gas_m_s,wall_m_s,outward_ratio,radius_m,incident_m2_s,particle_m2_s,angular_kg_s2,energy_w_m2'.split(',')
EXPECTED = set(itertools.product((300., 500., 1000.), (300., 500., 1000.), (6., 7.), (1e15, 1e20), (-1020., 0., 1020.), (-500., 0., 500.), (0., .5, 1., 2.)))
KB, AMU = 1.380649e-23, 1.66053906892e-27


def load(path):
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Wall-moment schema mismatch.')
        rows = {}
        for item in reader:
            row = {k: float(item[k]) for k in HEADER}
            if any(not math.isfinite(v) for v in row.values()):
                raise ValueError('Nonfinite wall moment.')
            key = tuple(row[k] for k in HEADER[:7])
            if key not in EXPECTED or key in rows or row['radius_m'] != .12:
                raise ValueError('Duplicate or undeclared wall state.')
            rows[key] = row
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete wall campaign.')
    return rows


def gaussian(x):
    return math.exp(-x*x/2)/math.sqrt(2*math.pi)


@lru_cache(None)
def integrate(temperature, mass_u, tangent):
    mass = mass_u * AMU
    sigma = math.sqrt(KB * temperature / mass)
    normal, _ = quad(lambda x: x*gaussian(x), 0, math.inf, epsabs=1e-13, epsrel=1e-13)
    third, _ = quad(lambda x: x**3*gaussian(x), 0, math.inf, epsabs=1e-13, epsrel=1e-13)
    transverse, _ = quad(lambda x: x*x*gaussian(x), -math.inf, math.inf, epsabs=1e-13, epsrel=1e-13)
    first, _ = quad(lambda x: (tangent+sigma*x)*gaussian(x), -math.inf, math.inf, epsabs=1e-10, epsrel=1e-13)
    second, _ = quad(lambda x: (tangent+sigma*x)**2*gaussian(x), -math.inf, math.inf, epsabs=1e-8, epsrel=1e-13)
    particle = sigma * normal
    angular = particle * mass * .12 * first
    energy = .5 * mass * sigma * (sigma*sigma*third + normal*(second+sigma*sigma*transverse))
    return particle, angular, energy


def audit():
    rows = load(OUT/'results.csv')
    lines = (OUT/'results.csv').read_text().splitlines()
    rejected = []
    invalid = lines[1].split(','); invalid[-1] = 'nan'
    with tempfile.TemporaryDirectory() as directory:
        for name, text in {'duplicate': lines+[lines[1]], 'missing': lines[:-1],
                           'stale_schema': ['temperature,wall_flux', '500,1'],
                           'nonfinite': [lines[0], ','.join(invalid), *lines[2:]]}.items():
            path = Path(directory)/name
            path.write_text('\n'.join(text)+'\n')
            try:
                load(path)
            except ValueError:
                rejected.append(name)
            else:
                raise AssertionError(name)
    maxima = {k: 0. for k in ('incident', 'particle', 'angular', 'energy')}
    checks = []
    for key, row in rows.items():
        t, tw, mass_u, density, u, uw, ratio = key
        pin, lin, ein = integrate(t, mass_u, u)
        pout, lout, eout = integrate(tw, mass_u, uw)
        incident = density * pin
        outward = ratio * incident
        incoming_l, outgoing_l = density*lin, outward*lout/pout
        incoming_e, outgoing_e = density*ein, outward*eout/pout
        angular_scale = incident*mass_u*AMU*.12*(math.sqrt(KB*t/(mass_u*AMU))+abs(u)+abs(uw))
        values = {'incident': (row['incident_m2_s'], incident, incident),
                  'particle': (row['particle_m2_s'], incident-outward, incident),
                  'angular': (row['angular_kg_s2'], incoming_l-outgoing_l, angular_scale),
                  'energy': (row['energy_w_m2'], incoming_e-outgoing_e, incoming_e+outgoing_e)}
        errors = {k: abs(actual-expected)/scale for k, (actual, expected, scale) in values.items()}
        for name, error in errors.items():
            maxima[name] = max(maxima[name], error)
        checks.append({'case': key, 'normalized_errors': errors})
    passed = all(v < 1e-10 for v in maxima.values())
    paths = ['scientific/continuous-extraction/wall_moments.rs', 'scientific/continuous-extraction/audit_wall_moments.py',
             'docs/requirements/studies/S-01-WALL-MOMENTS.md', 'output/graduate-wall-moments-20261130/results.csv']
    report = {'status': 'PASS' if passed else 'FAIL', 'rows': len(rows), 'maximums': maxima,
              'budget': 1e-10, 'rejected_inputs': rejected, 'checks': checks,
              'scope': 'Local Maxwellian boundary moments only; no measured surface law or device admission.',
              'sha256': {p: hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k not in ('checks', 'sha256')}, indent=2))
    assert passed, 'Wall moment quadrature gates failed.'


if __name__ == '__main__':
    audit()

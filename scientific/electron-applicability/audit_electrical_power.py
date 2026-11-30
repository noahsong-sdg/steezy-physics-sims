"""Independently check signed demand and continuous-window perturbation maxima."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import sys
import tempfile
import numpy as np
from scipy.interpolate import RegularGridInterpolator
from scipy.optimize import minimize_scalar
from audit_reaction_thermal import atomic_table
from audit_elastic_relaxation import coefficient
from audit_electron_tensor import verified_table, load as load_tensor

HEADER = ('te,magnetic_t,perpendicular,hold_temperature,radiation,elastic,potential_rate,'
          'electron_capacity_rate,demand,field_vm,max_amplitude,max_energy_ev').split(',')
EXPECTED = set(itertools.product((1., 5., 20.), (0., .05, .5), (0, 1), (0, 1)))
E, MASS = 1.602176634e-19, 9.1093837139e-31
DENSITY = 10/(1.380649e-23*500)
ION = np.array([5.391714996, 75.6400970, 122.45435913])
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()


def load(path):
    rows = {}
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Stale power screen schema.')
        for item in reader:
            if None in item or any(v is None for v in item.values()):
                raise ValueError('Invalid row width.')
            values = [float(item[k]) if item[k] else None for k in HEADER]
            key = tuple(values[:4])
            if (key not in EXPECTED or key in rows or any(v is None for v in values[:9])
                or any(v is not None and not math.isfinite(v) for v in values)):
                raise ValueError('Invalid or duplicate power row.')
            if values[8] < 0:
                if any(v is not None for v in values[9:]):
                    raise ValueError('Negative resistive demand cannot give a real field.')
            elif any(v is None or v < 0 for v in values[9:]) or not .05 <= values[11] <= 15:
                raise ValueError('Invalid field or maximum domain.')
            rows[key] = values
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete power screen.')
    return rows


def audit(atomic, elastic, output):
    manifest = json.loads((output/'run.json').read_text())
    if manifest['status'] != 'complete' or manifest['qualified'] or manifest['appIntegrationAllowed']:
        raise ValueError('Require a completed conditional screen.')
    for path, digest in manifest['inputSHA256'].items():
        if sha(path) != digest:
            raise ValueError('Stale power input: '+path)
    if sha(output/'power-regime.csv') != manifest['outputSHA256']:
        raise ValueError('Stale power output.')
    rows, tensor = load(output/'power-regime.csv'), load_tensor(elastic/'electron-tensor.csv')
    tables = [atomic_table(atomic/f'{k}96_li.dat') for k in ['acd', 'scd', 'plt', 'prb']]
    interpolation = [RegularGridInterpolator((t, n), v.transpose(1, 2, 0), bounds_error=True)
                     for n, t, v in tables]
    table = verified_table(elastic)
    exchange = coefficient(table, 64)
    failures, checks = [], []
    for key, row in sorted(rows.items()):
        te, b, perpendicular, hold_temperature = key
        nli = DENSITY/.99
        ne = nli*.01
        rec, ion, line, power = [10**fn([[math.log10(te), math.log10(ne*1e-6)]])[0]*ne*1e-6
                                / (E if k >= 2 else 1) for k, fn in enumerate(interpolation)]
        f = np.array([.99, .01, 0., 0.])
        flux = ion*f[:3]-rec*f[1:]
        terms = np.array([line@f[:3]+power@f[1:], ne*f[0]*exchange(te, .0430866663),
                          ION@flux, 1.5*te*flux.sum()])
        demand = terms.sum() if hold_temperature else terms[:2].sum()
        scale = abs(terms).sum() if hold_temperature else abs(terms[:2]).sum()
        demand_error = abs(row[8]-demand)/scale if scale else abs(row[8]-demand)
        term_error = float(np.max(np.abs(np.asarray(row[4:8])-terms))/abs(terms).sum())
        errors = [demand_error, term_error]
        if demand < 0:
            if row[9] is not None:
                failures.append([*key, 'cooling_boundary'])
        else:
            response = tensor[(te, b, 1, 512)][1 if perpendicular else 0]
            field = math.sqrt(demand*E/(.01*response))
            omega = E*b/MASS if perpendicular else 0.
            def amplitude(log_energy):
                energy = math.exp(log_energy)
                sigma = math.exp(np.interp(log_energy, np.log(table[:, 0]), np.log(table[:, 1])))
                speed = math.sqrt(2*E*energy/MASS)
                return field*speed/(te*math.hypot(DENSITY*sigma*speed, omega))
            candidates = [amplitude(math.log(e)) for e in table[:, 0]]
            for a, z in zip(table[:-1, 0], table[1:, 0]):
                result = minimize_scalar(lambda x: -amplitude(x), bounds=(math.log(a), math.log(z)),
                                         method='bounded', options={'xatol': 1e-13})
                if not result.success:
                    raise ValueError('Independent segment optimization failed.')
                candidates.append(-result.fun)
            largest = max(candidates)
            errors += [abs(row[9]/field-1) if field else abs(row[9]),
                       abs(row[10]/largest-1) if largest else abs(row[10])]
            if not math.isclose(amplitude(math.log(row[11])), row[10], rel_tol=1e-6, abs_tol=0):
                failures.append([*key, 'maximum_location'])
        if max(errors) >= 1e-6:
            failures.append([*key, 'independent_comparison'])
        checks.append(dict(case=key, errors=errors, exceeds_unit_amplitude=row[10] is not None and row[10] > 1))
    lines = (output/'power-regime.csv').read_text().splitlines()
    nan = lines.copy(); p = nan[1].split(','); p[10] = 'nan'; nan[1] = ','.join(p)
    wrong = lines.copy(); wrong[1] = '3,'+wrong[1].split(',', 1)[1]
    rejected = 0
    with tempfile.TemporaryDirectory() as directory:
        for variant in (['old,schema', *lines[1:]], lines[:-1], lines+[lines[1]], nan, wrong):
            path = Path(directory)/'bad.csv'; path.write_text('\n'.join(variant)+'\n')
            try:
                load(path)
            except (ValueError, TypeError):
                rejected += 1
            else:
                raise AssertionError('Malformed power screen accepted.')
    paths = [Path(__file__), output/'run.json', output/'power-regime.csv',
             Path(__file__).with_name('audit_reaction_thermal.py'),
             Path(__file__).with_name('audit_elastic_relaxation.py'),
             Path(__file__).with_name('audit_electron_tensor.py')]
    evidence = dict(status='PASS' if not failures else 'FAIL', qualified=False, appIntegrationAllowed=False,
        rows=len(rows), checks=checks, failures=failures, rejected_persisted_controls=rejected,
        rows_exceeding_unit_amplitude=sum(c['exceeds_unit_amplitude'] for c in checks),
        max_independent_relative_error=max(max(c['errors']) for c in checks),
        inputSHA256={str(p): sha(p) for p in paths})
    (output/'evidence.json').write_text(json.dumps(evidence, indent=2)+'\n')
    print(json.dumps({k: v for k, v in evidence.items() if k not in ('checks', 'failures', 'inputSHA256')}))
    if failures:
        raise SystemExit('Power screen checks failed; retain evidence.')


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('Supply atomic, elastic, and private output directories.')
    audit(*map(lambda p: Path(p).resolve(), sys.argv[1:]))

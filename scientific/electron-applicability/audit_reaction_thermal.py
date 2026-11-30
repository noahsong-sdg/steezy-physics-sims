"""Compare restricted coupled outputs with independent interpolation and integration."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import re
import sys
import tempfile
import numpy as np
from scipy.integrate import solve_ivp
from scipy.interpolate import RegularGridInterpolator
from audit_elastic_relaxation import coefficient
from audit_electron_tensor import verified_table

ROOT = Path(__file__).resolve().parents[2]
HEADER = ('initial_te,initial_fraction,heat_factor,scaled_duration,steps,elastic_enabled,duration_s,'
          'heat_ev_per_li_s,te,th,ne_m3,f0,f1,f2,f3,radiated_ev_per_li,max_inventory_residual,'
          'max_energy_residual,zero_exchange_control_error').split(',')
CASES = set(itertools.product((1., 5., 20.), (.01, .1), (0., 1.), (.1, 1.)))
EXPECTED = {(*case, steps, enabled) for case in CASES for steps in (512, 1024, 2048)
            for enabled in (0, 1) if enabled or steps == 2048}
ION = np.array([5.391714996, 75.6400970, 122.45435913])
POTENTIAL = np.r_[0., ION.cumsum()]
CHARGE = np.arange(4)
NLI = 10/(1.380649e-23*500*.99)
GAS = .0430866663
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()


def load(path):
    rows = {}
    with path.open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Stale coupled thermal schema.')
        for item in reader:
            if None in item or any(value is None for value in item.values()):
                raise ValueError('Coupled row width differs from its schema.')
            values = [float(item[name]) for name in HEADER]
            key = tuple(values[:6])
            if key not in EXPECTED or key in rows or not all(math.isfinite(v) for v in values):
                raise ValueError('Invalid or duplicate coupled row.')
            if min(values[6:]) < 0 or min(values[8:11]) <= 0:
                raise ValueError('Invalid coupled output domain.')
            rows[key] = np.array(values[6:])
    if set(rows) != EXPECTED:
        raise ValueError('Incomplete coupled campaign.')
    return rows


def atomic_table(path):
    blocks = re.split(r'^-+.*Z1=\s*\d+.*$', path.read_text(), flags=re.M)
    header = blocks[0].splitlines()
    sizes = list(map(int, header[0].split('/')[0].split()))
    if sizes[0] != 3 or sizes[3:] != [1, 3] or len(blocks) != 4:
        raise ValueError('Require complete unresolved lithium tables.')
    nd, nt = sizes[1:3]
    grid = [float(x) for line in header[1:] if not line.startswith('-') for x in line.split()]
    values = [np.array([float(x) for x in block.split('\nC')[0].split()]).reshape(nt, nd)
              for block in blocks[1:]]
    return np.array(grid[:nd]), np.array(grid[nd:]), np.array(values)


def audit(atomic, elastic, output):
    manifest_path = output/'run.json'
    manifest = json.loads(manifest_path.read_text())
    if manifest['status'] != 'complete' or manifest['qualified'] or manifest['appIntegrationAllowed']:
        raise ValueError('Require a completed conditional campaign.')
    for path, digest in manifest['inputSHA256'].items():
        if sha(path) != digest:
            raise ValueError('Stale input: '+path)
    if sha(output/'reaction-thermal.csv') != manifest['outputSHA256']:
        raise ValueError('Stale coupled output.')
    rows = load(output/'reaction-thermal.csv')
    tables = [atomic_table(atomic/f'{kind}96_li.dat') for kind in ['acd', 'scd', 'plt', 'prb']]
    for n, t, _ in tables:
        np.testing.assert_array_equal(n, tables[0][0])
        np.testing.assert_array_equal(t, tables[0][1])
    interpolation = [RegularGridInterpolator((t, n), v.transpose(1, 2, 0), bounds_error=True)
                     for n, t, v in tables]
    table = verified_table(elastic)
    exchange = coefficient(table, 64)
    exchange_coarse = coefficient(table, 32)
    def rates(f, ue):
        charge = CHARGE@f
        te = (ue-POTENTIAL@f)/(1.5*charge)
        ne = NLI*charge
        values = [10**fn([[np.log10(te), np.log10(ne*1e-6)]])[0]*ne*1e-6
                  / (1.602176634e-19 if k >= 2 else 1.) for k, fn in enumerate(interpolation)]
        return te, ne, values
    failures, checks = [], []
    max_reference = max_quadrature = 0.
    for case in sorted(CASES):
        te0, fraction, factor, scaled = case
        f0 = np.array([1-fraction, fraction, 0., 0.])
        ue0 = POTENTIAL@f0+1.5*fraction*te0
        _, _, (rec, ion, line, power) = rates(f0, ue0)
        flux = ion*f0[:3]-rec*f0[1:]
        loss = line@f0[:3]+power@f0[1:]
        scale = 1.5*fraction*te0/(loss+abs(ION@flux)+1.5*te0*abs(flux.sum()))
        duration, heat = scaled*scale, factor*loss
        quad_error = abs(exchange_coarse(te0, GAS)/exchange(te0, GAS)-1)
        max_quadrature = max(max_quadrature, quad_error)
        def rhs(time, state):
            f, ue, uh = state[:4], state[4], state[5]
            te, ne, (rec, ion, line, power) = rates(f, ue)
            flux = ion*f[:3]-rec*f[1:]
            radiation = line@f[:3]+power@f[1:]
            transfer = ne*f[0]*exchange(te, uh/1.5)
            return np.r_[-flux[0], flux[:2]-flux[1:], flux[2], heat-radiation-transfer, transfer, radiation]
        initial = np.r_[f0, ue0, 1.5*GAS, 0.]
        references = [solve_ivp(rhs, (0, duration), initial, method='DOP853', rtol=tol, atol=tol*.01)
                      for tol in (1e-10, 1e-12)]
        if not all(r.success for r in references):
            raise ValueError('Independent integration failed.')
        def observables(state):
            te, ne, _ = rates(state[:4], state[4])
            return np.r_[te, state[5]/1.5, ne, state[:4]]
        target = observables(references[-1].y[:, -1])
        def error(values):
            return np.r_[np.abs(values[:3]/target[:3]-1), np.max(np.abs(values[3:]-target[3:]))]
        reference_error = float(error(observables(references[0].y[:, -1])).max())
        max_reference = max(max_reference, reference_error)
        outputs, errors = [], []
        for steps in (512, 1024, 2048):
            row = rows[(*case, steps, 1)]
            values = row[2:9]
            outputs.append(values)
            errors.append(error(values))
            ledger = abs(POTENTIAL@values[3:]+1.5*(CHARGE@values[3:])*values[0]+1.5*values[1]
                         +row[9]-ue0-1.5*GAS-heat*duration)/(ue0+1.5*GAS+heat*duration+row[9])
            if (row[10] >= 1e-10 or row[11] >= 1e-10 or ledger >= 1e-10
                or abs(values[3:].sum()-1) >= 1e-10 or abs(values[2]/(NLI*(CHARGE@values[3:]))-1) >= 1e-10
                or abs(row[0]/duration-1) >= 1e-10 or abs(row[1]-heat)/(loss+1) >= 1e-10):
                failures.append([*case, steps, 'ledger_or_identity'])
        differences = [np.r_[np.abs(outputs[i][:3]-outputs[i+1][:3])/target[:3],
                              np.max(np.abs(outputs[i][3:]-outputs[i+1][3:]))] for i in (0, 1)]
        budgets = np.array([.001, .001, .001, 1e-4])
        if (np.any(errors[-1] >= budgets) or np.any(differences[-1] >= budgets)
            or np.any(differences[1] > differences[0]+1e-10)):
            failures.append([*case, 'accuracy_or_refinement'])
        control = rows[(*case, 2048, 0)]
        if control[-1] >= 1e-12 or abs(control[3]/GAS-1) >= 1e-12:
            failures.append([*case, 'zero_exchange_control'])
        if reference_error >= 1e-6 or quad_error >= 1e-8:
            failures.append([*case, 'independent_reference'])
        checks.append(dict(case=case, errors=np.array(errors).tolist(), differences=np.array(differences).tolist(),
                           relative_thermal_feedback=(outputs[-1][:3]/control[2:5]-1).tolist()))
    lines = (output/'reaction-thermal.csv').read_text().splitlines()
    nan = lines.copy(); parts = nan[1].split(','); parts[8] = 'nan'; nan[1] = ','.join(parts)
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
                raise AssertionError('Invalid persisted campaign accepted.')
    paths = [Path(__file__), manifest_path, output/'reaction-thermal.csv',
             Path(__file__).with_name('audit_elastic_relaxation.py'),
             Path(__file__).with_name('audit_electron_tensor.py')]
    evidence = dict(status='PASS' if not failures else 'FAIL', qualified=False, appIntegrationAllowed=False,
        rows=len(rows), checks=checks, failures=failures, rejected_persisted_controls=rejected,
        max_reference_refinement=max_reference, max_initial_quadrature_difference=max_quadrature,
        max_fine_errors=np.max([c['errors'][-1] for c in checks], axis=0).tolist(),
        inputSHA256={str(p): sha(p) for p in paths})
    (output/'evidence.json').write_text(json.dumps(evidence, indent=2)+'\n')
    print(json.dumps({k: v for k, v in evidence.items() if k not in ('checks', 'inputSHA256', 'failures')}))
    if failures:
        raise SystemExit('Coupled criteria failed; retain the evidence.')


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('Supply atomic, elastic, and private output directories.')
    audit(*map(lambda p: Path(p).resolve(), sys.argv[1:]))

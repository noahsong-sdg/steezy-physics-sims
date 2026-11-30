"""Run and independently audit the declared finite-window exposure diagnostic."""
import csv
import hashlib
import itertools
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import numpy as np
from scipy.integrate import quad
from scipy.optimize import brentq, minimize_scalar
from scipy.special import gammainc
from audit_electrical_power import load as load_power, E, MASS, DENSITY
from audit_electron_tensor import verified_table

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parents[1]
HEADER = ('te,magnetic_t,perpendicular,hold_temperature,intervals,window_probability,'
          'affected_probability_fraction,affected_response_fraction,negative_mass_per_window').split(',')
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()


def load(path):
    expected = set(itertools.product((1., 5., 20.), (0., .05, .5), (0, 1), (0, 1), (128, 256, 512)))
    rows = {}
    with path.open() as stream:
        reader = csv.reader(stream)
        if next(reader, None) != HEADER:
            raise ValueError('Stale exposure schema.')
        for row in reader:
            if len(row) != 9:
                raise ValueError('Invalid exposure width.')
            values = list(map(float, row))
            key, data = tuple(values[:5]), np.array(values[5:])
            if key not in expected or key in rows or not np.isfinite(data).all():
                raise ValueError('Invalid or duplicate exposure case.')
            if not 0 < data[0] <= 1 or np.any(data[1:3] < 0) or np.any(data[1:3] > 1+1e-12) or data[3] < 0:
                raise ValueError('Invalid exposure fractions.')
            rows[key] = data
    if set(rows) != expected:
        raise ValueError('Incomplete exposure cases.')
    return rows


def reference(table, te, b, field, perpendicular):
    omega = E*b/MASS if perpendicular else 0.
    log_energy, log_sigma = np.log(table[:, 0]), np.log(table[:, 1])
    def nu(energy):
        return DENSITY*math.exp(np.interp(math.log(energy), log_energy, log_sigma))*math.sqrt(2*E*energy/MASS)
    def amplitude(energy):
        return field*math.sqrt(2*E*energy/MASS)/(te*math.hypot(nu(energy), omega))
    def probability(energy):
        return 2*math.sqrt(energy)*math.exp(-energy/te)/(math.sqrt(math.pi)*te**1.5)
    def response(energy):
        frequency = nu(energy)
        return energy*probability(energy)*frequency/(frequency**2+omega**2)
    totals = np.zeros(5)
    for a, b in zip(table[:-1, 0], table[1:, 0]):
        peak = minimize_scalar(lambda x: -amplitude(math.exp(x)), bounds=(math.log(a), math.log(b)),
                               method='bounded', options={'xatol': 1e-13})
        if not peak.success:
            raise ValueError('Independent peak search failed.')
        cuts = sorted(set([a, b, math.exp(peak.x)]))
        roots = []
        for lo, hi in zip(cuts[:-1], cuts[1:]):
            if (amplitude(lo)-1)*(amplitude(hi)-1) < 0:
                roots.append(brentq(lambda x: amplitude(x)-1, lo, hi, xtol=1e-14, rtol=1e-14))
        cuts = sorted(set(cuts+roots))
        for lo, hi in zip(cuts[:-1], cuts[1:]):
            selected = float(amplitude(math.sqrt(lo*hi)) > 1)
            p = quad(probability, lo, hi, epsabs=1e-14, epsrel=1e-11)[0]
            r = quad(response, lo, hi, epsabs=1e-35, epsrel=1e-11)[0]
            def negative(energy):
                value = amplitude(energy)
                return probability(energy)*(value-1)**2/(4*value) if value > 1 else 0.
            negative_integral = quad(negative, lo, hi, epsabs=1e-14, epsrel=1e-11)[0]
            totals += [p, p*selected, r, r*selected, negative_integral]
    window = gammainc(1.5, table[-1, 0]/te)-gammainc(1.5, table[0, 0]/te)
    if abs(totals[0]-window) > 1e-12:
        raise ValueError('Window integral disagrees with analytic gamma integral.')
    return np.array([window, totals[1]/totals[0], totals[3]/totals[2], totals[4]/totals[0]])


def audit(output, table, power):
    record = json.loads((output/'run.json').read_text())
    if record['status'] != 'complete' or record['qualified'] or record['appIntegrationAllowed']:
        raise ValueError('Require completed conditional exposure run.')
    for path, digest in record['inputSHA256'].items():
        if sha(path) != digest:
            raise ValueError('Stale exposure input: '+path)
    if sha(output/'exposure.csv') != record['outputSHA256']:
        raise ValueError('Stale exposure output.')
    rows = load(output/'exposure.csv')
    checks, failures = [], []
    for key, old in sorted(power.items()):
        independent = reference(table, key[0], key[1], old[9], bool(key[2]))
        finest = rows[(*key, 512)]
        error = float(np.max(np.abs(finest-independent)))
        change = float(np.max(np.abs(finest-rows[(*key, 256)])))
        coarse_change = float(np.max(np.abs(rows[(*key, 256)]-rows[(*key, 128)])))
        if max(error, change) >= 1e-6:
            failures.append(list(key))
        checks.append(dict(case=key, independentAbsoluteError=error,
                           fineAbsoluteChange=change, coarseAbsoluteChange=coarse_change))
    evidence = dict(status='PASS' if not failures else 'FAIL', qualified=False, appIntegrationAllowed=False,
        rows=len(rows), cases=len(checks), failures=failures, checks=checks,
        maxIndependentAbsoluteError=max(c['independentAbsoluteError'] for c in checks),
        maxFineAbsoluteChange=max(c['fineAbsoluteChange'] for c in checks),
        minimumAffectedResponseFraction=min(rows[(*key, 512)][2] for key in power),
        maximumAffectedResponseFraction=max(rows[(*key, 512)][2] for key in power),
        sourceSHA256=sha(__file__), outputSHA256=sha(output/'exposure.csv'))
    (output/'evidence.json').write_text(json.dumps(evidence, indent=2)+'\n')
    print(json.dumps({k: v for k, v in evidence.items() if k not in ('checks', 'failures')}))
    if failures:
        raise ValueError('Exposure comparison failed; preserve evidence.')


def run(elastic, prior, output):
    if output.exists():
        raise FileExistsError(output)
    old_record = json.loads((prior/'run.json').read_text())
    old_evidence = json.loads((prior/'evidence.json').read_text())
    if (old_record['status'] != 'complete' or old_record['qualified'] or old_record['appIntegrationAllowed']
        or old_evidence['status'] != 'PASS' or old_evidence['rows'] != 36 or old_evidence['failures']):
        raise ValueError('Require completed and independently checked power screen.')
    for record in [old_record, old_evidence]:
        for path, digest in record['inputSHA256'].items():
            if sha(path) != digest:
                raise ValueError('Stale retained power source: '+path)
    if sha(prior/'power-regime.csv') != old_record['outputSHA256']:
        raise ValueError('Stale retained power output.')
    table = verified_table(elastic)
    table_path = elastic/'momentum_transfer.csv'
    if sha(table_path) != old_record['inputSHA256'][str(table_path)]:
        raise ValueError('Cross-section identity differs from power screen.')
    power = load_power(prior/'power-regime.csv')
    if any(row[9] is None for row in power.values()):
        raise ValueError('This protocol requires nonnegative resistive demands.')
    inputs = [Path(__file__), SOURCE/'electrical_exposure.rs', SOURCE/'electron_tensor.rs',
              SOURCE/'test_electrical_exposure.py',
              SOURCE/'audit_electrical_power.py', SOURCE/'audit_electron_tensor.py',
              ROOT/'docs/requirements/studies/S-01-ELECTRICAL-EXPOSURE.md',
              table_path, prior/'run.json', prior/'evidence.json', prior/'power-regime.csv']
    record = dict(status='prepared', qualified=False, appIntegrationAllowed=False,
                  inputSHA256={str(p): sha(p) for p in inputs})
    output.mkdir()
    def save():
        (output/'run.json').write_text(json.dumps(record, indent=2)+'\n')
    save()
    try:
        binary = output/'electrical-exposure'
        compiler = Path.home()/'.cargo/bin/rustc'
        record['compiler'] = subprocess.check_output([str(compiler), '--version'], text=True).strip()
        subprocess.run([str(compiler), '--edition=2021', '-O', str(SOURCE/'electrical_exposure.rs'), '-o', str(binary)],
                       check=True, timeout=60)
        record['binarySHA256'] = sha(binary)
        argv = ['/usr/bin/time', '-l', str(binary), str(table_path), str(prior/'power-regime.csv')]
        record['argv'] = argv
        save()
        start = time.monotonic()
        with (output/'exposure.csv').open('x') as stream, (output/'run.log').open('x') as log:
            result = subprocess.run(argv, stdout=stream, stderr=log, timeout=60,
                env=dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1'))
        record.update(status='complete' if result.returncode == 0 else 'failed', exitCode=result.returncode,
            wallTimeS=time.monotonic()-start, outputSHA256=sha(output/'exposure.csv'), logSHA256=sha(output/'run.log'),
            maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size', (output/'run.log').read_text()).group(1)))
        save()
        if result.returncode:
            raise RuntimeError('Native exposure calculation failed.')
        audit(output, table, power)
    except Exception as error:
        record['error'] = repr(error)
        if record['status'] != 'complete':
            record['status'] = 'failed'
        save()
        raise


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('Supply elastic, retained power, and new private output directories.')
    run(*(Path(p).resolve() for p in sys.argv[1:]))

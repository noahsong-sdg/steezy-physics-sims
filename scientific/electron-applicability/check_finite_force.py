"""Compare finite-force upwind transport with analytic characteristics and moments."""
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import time
import numpy as np
import scipy
from scipy.special import log_ndtr


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__ == '__main__':
    executable, output, raw = map(Path, sys.argv[1:])
    source = Path(__file__).with_name('finite_force.rs')
    identities = dict(source=digest(source), executable=digest(executable), runner=digest(Path(__file__)))
    raw.mkdir(exist_ok=False)
    rows = []
    for alpha in (0.1, 1., 5., 10.):
        for cells in (32768, 65536, 131072, 262144):
            payload = f'{alpha} {cells}\n'
            start = time.monotonic()
            result = subprocess.run(['/usr/bin/time', '-l', str(executable.resolve())],
                                    input=payload, text=True, capture_output=True)
            elapsed = time.monotonic()-start
            name = f'{alpha}-{cells}'
            for suffix, text in (('in', payload), ('csv', result.stdout), ('time.txt', result.stderr)):
                (raw/f'{name}.{suffix}').write_text(text)
            row = dict(alpha=alpha, cells=cells, returnCode=result.returncode,
                       elapsedSeconds=elapsed, balancePassed=False, accuracyPassed=False)
            if result.returncode == 0:
                lines = result.stdout.splitlines()
                values = dict(zip(lines[0].split(','), map(float, lines[1].split(','))))
                profile = np.loadtxt(io.StringIO(result.stdout), delimiter=',', skiprows=3)
                peak = re.search(r'(\d+)\s+maximum resident set size', result.stderr)
                if not peak or profile.ndim != 2 or profile.shape[1] != 2 or len(profile) < 4096:
                    raise ValueError('Incomplete diagnostic output')
                if not np.isfinite(profile).all() or not np.isfinite(list(values.values())).all():
                    raise ValueError('Nonfinite diagnostic output')
                if values['alpha'] != alpha or values['cells'] != cells:
                    raise ValueError('Changed force or mesh')
                v = profile[:, 0]
                exact = np.exp(-np.log(alpha)+1/(2*alpha*alpha)-v/alpha+log_ndtr(v-1/alpha))
                mass, mean, second = (values[k] for k in ('mass', 'mean', 'second'))
                edge = values['last_center']+values['step']
                flux = values['outflow']
                ledger = max(abs(values['source_mass']-mass-flux),
                    abs(mean-values['source_mean']-alpha*mass+flux*edge),
                    abs(second-values['source_second']-2*alpha*mean-alpha*values['step']*mass+flux*edge*edge)) / max(1., second, values['source_second'])
                density_error = abs(mass-1)
                drift_error = abs(mean-alpha)/max(1., alpha)
                second_error = abs(second/(1+2*alpha*alpha)-1)
                work = alpha*mean
                bath_loss = (second-values['source_second'])/2
                energy_error = abs(bath_loss/work-1) if work > 0 else float('inf')
                profile_error = float(np.max(abs(profile[:, 1]-exact)))
                positive = values['minimum'] >= 0 and np.min(profile[:, 1]) >= 0
                balanced = bool(positive and ledger <= 1e-9)
                accurate = bool(balanced and density_error <= 1e-9 and drift_error <= 1e-6
                    and second_error <= 1e-3 and energy_error <= 1e-3 and profile_error <= 1e-3)
                row.update(values, peakRSSBytes=int(peak[1]), sampledProfileCount=len(profile),
                    densityError=density_error, relativeDriftError=drift_error,
                    relativeSecondMomentError=second_error, relativePhysicalEnergyMismatch=energy_error,
                    sampledProfileMaximumAbsoluteError=profile_error, discreteLedgerError=ledger,
                    appliedWork=work, bathLoss=bath_loss,
                    numericalDiffusionHeating=alpha*values['step']*mass/2,
                    balancePassed=balanced, accuracyPassed=accurate)
            rows.append(row)
            with (raw/'calls.jsonl').open('a') as stream:
                stream.write(json.dumps(row)+'\n')
            print(json.dumps(row), flush=True)
    if identities != dict(source=digest(source), executable=digest(executable), runner=digest(Path(__file__))):
        raise ValueError('Program changed during campaign')
    (raw/'manifest.json').write_text(json.dumps({p.name: digest(p) for p in sorted(raw.iterdir())}, indent=2)+'\n')
    final = [r for r in rows if r['cells'] == 262144]
    summary = dict(callCount=len(rows), balancePassingCalls=sum(r['balancePassed'] for r in rows),
        finalCaseCount=len(final), passingFinalCases=sum(r['accuracyPassed'] for r in final), calls=rows,
        programSHA256=identities, rawManifestSHA256=digest(raw/'manifest.json'),
        numpyVersion=np.__version__, scipyVersion=scipy.__version__, pythonVersion=sys.version,
        physicalValidation=False, lithiumCollisionModel=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    sys.exit(0 if len(rows) == 16 and len(final) == 4 and all(r['balancePassed'] for r in rows)
             and all(r['accuracyPassed'] for r in final) else 1)

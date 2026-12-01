"""Run the declared Rust campaign beside restricted source data."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from audit_electron_tensor import verified_table

ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(__file__).resolve().parent
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()


def run(atomic, elastic, output):
    if output.exists():
        raise FileExistsError(output)
    provenance = json.loads((atomic/'energy-input-provenance.json').read_text())
    files = [atomic/f'{kind}96_li.dat' for kind in ['acd', 'scd', 'plt', 'prb']]
    for path in files:
        if sha(path) != provenance[path.name]['sha256']:
            raise ValueError('Stale atomic source: '+path.name)
    verified_table(elastic)
    files.append(elastic/'momentum_transfer.csv')
    inputs = files + [atomic/'energy-input-provenance.json', elastic/'inventory.json',
        elastic/'momentum_transfer.html', Path(__file__),
        ROOT/'docs/requirements/studies/S-01-REACTION-THERMAL.md']
    inputs += [SOURCE/name for name in ['lithium_two_temperature.rs', 'lithium_closed.rs',
        'lithium_balance.rs', 'lithium_transient.rs', 'thermal_exchange.rs', 'elastic_cooling.rs',
        'electron_tensor.rs', 'audit_electron_tensor.py']]
    output.mkdir()
    record = dict(status='prepared', qualified=False, appIntegrationAllowed=False,
                  inputSHA256={str(p): sha(p) for p in inputs})
    def save():
        (output/'run.json').write_text(json.dumps(record, indent=2)+'\n')
    save()
    try:
        binary = output/'lithium-two-temperature'
        compiler = Path.home()/'.cargo/bin/rustc'
        record['compiler'] = subprocess.check_output([str(compiler), '--version'], text=True).strip()
        subprocess.run([str(compiler), '--edition=2021', '-O', str(SOURCE/'lithium_two_temperature.rs'),
                        '-o', str(binary)], check=True, timeout=60)
        record['binarySHA256'] = sha(binary)
        argv = ['/usr/bin/time', '-l', str(binary), *map(str, files)]
        record['argv'] = argv
        save()
        start = time.monotonic()
        with (output/'reaction-thermal.csv').open('x') as stream, (output/'run.log').open('x') as log:
            result = subprocess.run(argv, stdout=stream, stderr=log, timeout=240,
                                    env=dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1'))
        record.update(status='complete' if result.returncode == 0 else 'failed',
                      exitCode=result.returncode, wallTimeS=time.monotonic()-start,
                      maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',
                          (output/'run.log').read_text()).group(1)),
                      outputSHA256=sha(output/'reaction-thermal.csv'), logSHA256=sha(output/'run.log'))
        save()
        if result.returncode:
            raise RuntimeError('Rust campaign failed; retain its inputs and outputs.')
        print(json.dumps({k: record[k] for k in ['status', 'exitCode', 'wallTimeS', 'maximumResidentSetBytes']}))
    except Exception as error:
        record.update(status='failed', error=repr(error))
        save()
        raise


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('Supply atomic, elastic, and new private output directories.')
    run(*map(lambda p: Path(p).resolve(), sys.argv[1:]))

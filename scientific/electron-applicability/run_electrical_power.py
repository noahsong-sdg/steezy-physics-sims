"""Run the declared power-regime screen with verified private inputs."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from audit_electron_tensor import verified_table, load

ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(__file__).resolve().parent
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()


def require_tensor_record(record):
    if record.get('status') != 'TENSOR_WINDOW_PASS' or record.get('rows') != 108 or record.get('failures') != []:
        raise ValueError('Require the retained numerical response checks.')


def run(atomic, elastic, output):
    if output.exists():
        raise FileExistsError(output)
    provenance = json.loads((atomic/'energy-input-provenance.json').read_text())
    files = [atomic/f'{kind}96_li.dat' for kind in ['acd', 'scd', 'plt', 'prb']]
    for path in files:
        if sha(path) != provenance[path.name]['sha256']:
            raise ValueError('Stale atomic source.')
    verified_table(elastic)
    tensor_evidence = json.loads((elastic/'electron-tensor-evidence.json').read_text())
    require_tensor_record(tensor_evidence)
    for path in [elastic/'electron-tensor.csv', elastic/'momentum_transfer.csv', SOURCE/'electron_tensor.rs']:
        if sha(path) != tensor_evidence['sha256'][str(path)]:
            raise ValueError('Stale response source: '+str(path))
    load(elastic/'electron-tensor.csv')
    files += [elastic/'momentum_transfer.csv', elastic/'electron-tensor.csv']
    inputs = files + [Path(__file__), atomic/'energy-input-provenance.json', elastic/'inventory.json',
        elastic/'momentum_transfer.html', elastic/'electron-tensor-evidence.json',
        ROOT/'docs/requirements/studies/S-01-ELECTRICAL-POWER-REGIME.md']
    inputs += [SOURCE/name for name in ['electrical_power_regime.rs', 'lithium_closed.rs', 'lithium_balance.rs',
        'lithium_transient.rs', 'thermal_exchange.rs', 'elastic_cooling.rs', 'electron_tensor.rs', 'audit_electron_tensor.py']]
    output.mkdir()
    record = dict(status='prepared', qualified=False, appIntegrationAllowed=False,
                  inputSHA256={str(p): sha(p) for p in inputs})
    def save():
        (output/'run.json').write_text(json.dumps(record, indent=2)+'\n')
    save()
    try:
        binary = output/'electrical-power-regime'
        compiler = Path.home()/'.cargo/bin/rustc'
        record['compiler'] = subprocess.check_output([str(compiler), '--version'], text=True).strip()
        subprocess.run([str(compiler), '--edition=2021', '-O', str(SOURCE/'electrical_power_regime.rs'),
                        '-o', str(binary)], check=True, timeout=60)
        record['binarySHA256'] = sha(binary)
        argv = ['/usr/bin/time', '-l', str(binary), *map(str, files)]
        record['argv'] = argv
        save()
        start = time.monotonic()
        with (output/'power-regime.csv').open('x') as stream, (output/'run.log').open('x') as log:
            result = subprocess.run(argv, stdout=stream, stderr=log, timeout=60,
                                    env=dict(os.environ, OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1'))
        record.update(status='complete' if result.returncode == 0 else 'failed', exitCode=result.returncode,
            wallTimeS=time.monotonic()-start, outputSHA256=sha(output/'power-regime.csv'),
            maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',
                (output/'run.log').read_text()).group(1)), logSHA256=sha(output/'run.log'))
        save()
        if result.returncode:
            raise RuntimeError('Native screen failed; preserve the outputs.')
        print(json.dumps({k: record[k] for k in ['status', 'exitCode', 'wallTimeS', 'maximumResidentSetBytes']}))
    except Exception as error:
        record.update(status='failed', error=repr(error))
        save()
        raise


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('Supply atomic, elastic, and new private output directories.')
    run(*map(lambda p: Path(p).resolve(), sys.argv[1:]))

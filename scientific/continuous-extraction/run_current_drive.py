"""Run the declared native campaign and preserve its original-control comparison."""
import hashlib
import json
from pathlib import Path
import resource
import subprocess
import time

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-current-drive-20261130'


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run():
    receipt = OUT/'run.json'
    if receipt.exists():
        raise ValueError('Use a new campaign directory; preserve the existing receipt.')
    paths = [Path(__file__), ROOT/'docs/requirements/studies/S-01-CURRENT-DRIVE.md']
    paths += [ROOT/'scientific/continuous-extraction'/name for name in
              ('current_drive.rs', 'losses.rs', 'coupled.rs', 'reference.rs', 'outlet_regions.rs')]
    paths += [OUT/'current-drive', OUT/'losses', ROOT/'output/graduate-study-losses-20261130/separator.csv']
    result = dict(status='RUNNING', sha256={str(p.relative_to(ROOT)): sha(p) for p in paths})
    receipt.write_text(json.dumps(result, indent=2)+'\n')
    started = time.monotonic()
    for executable, name in [('losses', 'baseline.csv'), ('current-drive', 'current.csv')]:
        with (OUT/name).open('w') as output, (OUT/(name+'.stderr')).open('w') as error:
            completed = subprocess.run([str(OUT/executable)], stdout=output, stderr=error, check=False)
        if completed.returncode:
            result.update(status='RUN_FAILED', failed_executable=executable, returncode=completed.returncode)
            receipt.write_text(json.dumps(result, indent=2)+'\n')
            raise RuntimeError('Native run failed; inspect retained output.')
    original = ROOT/'output/graduate-study-losses-20261130/separator.csv'
    unchanged = (OUT/'baseline.csv').read_bytes() == original.read_bytes()
    result.update(status='RUN_COMPLETE' if unchanged else 'BASELINE_CHANGED',
                  baseline_byte_identical=unchanged, elapsed_s=time.monotonic()-started,
                  child_peak_rss_platform_units=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)
    for p in (OUT/'baseline.csv', OUT/'current.csv'):
        result['sha256'][str(p.relative_to(ROOT))] = sha(p)
    receipt.write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps(result, indent=2))
    if not unchanged:
        raise ValueError('Shared solver changed the original campaign.')


if __name__ == '__main__':
    run()

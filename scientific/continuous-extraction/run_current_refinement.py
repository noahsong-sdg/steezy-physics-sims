"""Preserve the bounded native follow-up and its executed dependencies."""
import hashlib
import json
from pathlib import Path
import resource
import subprocess
import time

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-current-drive-20261130'


def run():
    receipt = OUT/'refinement-run.json'
    if receipt.exists():
        raise ValueError('Preserve the existing refinement run.')
    paths = [Path(__file__), ROOT/'docs/requirements/studies/S-01-CURRENT-REFINEMENT.md', OUT/'current-refinement']
    paths += [ROOT/'scientific/continuous-extraction'/name for name in
              ('current_refinement.rs', 'losses.rs', 'coupled.rs', 'reference.rs', 'outlet_regions.rs')]
    result = dict(status='RUNNING', sha256={str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    receipt.write_text(json.dumps(result, indent=2)+'\n')
    started = time.monotonic()
    with (OUT/'refinement.csv').open('w') as output, (OUT/'refinement.stderr').open('w') as error:
        child = subprocess.run([str(OUT/'current-refinement')], stdout=output, stderr=error, check=False)
    result.update(status='RUN_COMPLETE' if child.returncode == 0 else 'RUN_FAILED', returncode=child.returncode,
                  elapsed_s=time.monotonic()-started,
                  child_peak_rss_platform_units=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)
    result['sha256']['output/graduate-current-drive-20261130/refinement.csv'] = hashlib.sha256((OUT/'refinement.csv').read_bytes()).hexdigest()
    receipt.write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps(result, indent=2))
    if child.returncode:
        raise RuntimeError('Refinement failed; inspect retained output.')


if __name__ == '__main__':
    run()

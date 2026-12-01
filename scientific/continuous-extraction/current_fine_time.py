"""Execute and audit the final declared time check; preserve earlier failures."""
import csv
import hashlib
import json
from pathlib import Path
import resource
import subprocess
import time
from audit_current_drive import HEADER, ROOT, OUT, derive
from audit_current_refinement import load


def run():
    receipt = OUT/'fine-time.json'
    if receipt.exists():
        raise ValueError('Preserve the existing fine-time result.')
    paths = [Path(__file__), OUT/'current-fine-time', OUT/'refinement.csv',
             ROOT/'docs/requirements/studies/S-01-CURRENT-FINE-TIME.md']
    paths += [ROOT/'scientific/continuous-extraction'/name for name in
              ('current_fine_time.rs','losses.rs','outlet_regions.rs','coupled.rs','reference.rs',
               'audit_current_drive.py','audit_current_refinement.py')]
    result = dict(status='RUNNING',sha256={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    receipt.write_text(json.dumps(result,indent=2)+'\n')
    start = time.monotonic()
    with (OUT/'fine-time.csv').open('w') as output, (OUT/'fine-time.stderr').open('w') as error:
        child = subprocess.run([str(OUT/'current-fine-time')],stdout=output,stderr=error,check=False)
    result.update(returncode=child.returncode,elapsed_s=time.monotonic()-start,
                  child_peak_rss_platform_units=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)
    result['sha256']['output/graduate-current-drive-20261130/fine-time.csv'] = hashlib.sha256((OUT/'fine-time.csv').read_bytes()).hexdigest()
    if child.returncode:
        result['status'] = 'RUN_FAILED'
        receipt.write_text(json.dumps(result,indent=2)+'\n')
        raise RuntimeError('Fine-time run failed; preserve the output.')
    with (OUT/'fine-time.csv').open() as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != HEADER:
            raise ValueError('Stale fine-time schema.')
        rows = [{k:float(v) for k,v in r.items()} for r in reader]
    if [tuple(r[k] for k in HEADER[:5]) for r in rows] != [(64.,5.,0.,512.,32768.),(64.,5.,0.,512.,65536.)]:
        raise ValueError('Unexpected fine-time case or grid.')
    fine = rows[1]
    fields = ['purity','recovery','product_kg_s','omega_rad_s','neutral_drive_w','slip_w']
    comparisons = []
    spatial_control = load(OUT/'refinement.csv')[64.,5.,0.,256,16384]
    for name,coarse in [('time',rows[0]),('combined_space_time',spatial_control)]:
        errors = {k:abs(coarse[k]-fine[k])/abs(fine[k]) for k in fields}
        change = abs(derive(coarse)['birth_w']-derive(fine)['birth_w'])
        comparisons.append(dict(dimension=name,errors=errors,birth_change_w=change,
                                passed=max(errors.values()) < .01 and change < max(1e-12,.01*abs(derive(fine)['birth_w']))))
    balances = all(max(r[k] for k in ('species_error','momentum_error','energy_error')) < 1e-10 and r['numerical_fraction'] < .01 for r in rows)
    result.update(status='FINE_TIME_PASS' if balances and all(c['passed'] for c in comparisons) else 'FINE_TIME_LIMIT',
                  comparisons=comparisons,balances_passed=balances,finest=dict(**fine,**derive(fine)),
                  qualified=False,app_integration_allowed=False)
    receipt.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k != 'sha256'},indent=2))


if __name__ == '__main__':
    run()

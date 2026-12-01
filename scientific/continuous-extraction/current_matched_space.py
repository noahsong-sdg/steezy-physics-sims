"""Run the matched spatial check and keep earlier comparison failures."""
import csv
import hashlib
import json
import math
from pathlib import Path
import subprocess
import time
from audit_current_drive import ROOT, OUT, HEADER, derive


def run():
    receipt = OUT/'matched-space.json'
    if receipt.exists():
        raise ValueError('Preserve the existing spatial check.')
    paths = [Path(__file__), OUT/'current-matched-space', OUT/'fine-time.json', OUT/'fine-time.csv',
             ROOT/'docs/requirements/studies/S-01-CURRENT-MATCHED-SPACE.md']
    paths += [ROOT/'scientific/continuous-extraction'/name for name in
              ('current_matched_space.rs','losses.rs','outlet_regions.rs','coupled.rs','reference.rs','audit_current_drive.py')]
    result = dict(status='RUNNING',sha256={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    receipt.write_text(json.dumps(result,indent=2)+'\n')
    start = time.monotonic()
    with (OUT/'matched-space.csv').open('w') as output, (OUT/'matched-space.stderr').open('w') as error:
        child = subprocess.run([str(OUT/'current-matched-space')],stdout=output,stderr=error,check=False)
    result.update(returncode=child.returncode,elapsed_s=time.monotonic()-start)
    result['sha256']['output/graduate-current-drive-20261130/matched-space.csv'] = hashlib.sha256((OUT/'matched-space.csv').read_bytes()).hexdigest()
    if child.returncode:
        result['status'] = 'RUN_FAILED'
        receipt.write_text(json.dumps(result,indent=2)+'\n')
        raise RuntimeError('Spatial check failed; preserve the output.')
    def read(path):
        with path.open() as stream:
            reader = csv.DictReader(stream)
            if reader.fieldnames != HEADER:
                raise ValueError('Stale final-check schema.')
            rows = [{k:float(v) for k,v in r.items()} for r in reader]
        if any(not math.isfinite(v) for r in rows for v in r.values()):
            raise ValueError('Nonfinite final-check result.')
        return rows
    rows = read(OUT/'matched-space.csv')
    if len(rows) != 1 or tuple(rows[0][k] for k in HEADER[:5]) != (64.,5.,0.,256.,65536.):
        raise ValueError('Unexpected spatial check.')
    fine_rows = read(OUT/'fine-time.csv')
    if [tuple(r[k] for k in HEADER[:5]) for r in fine_rows] != [(64.,5.,0.,512.,32768.),(64.,5.,0.,512.,65536.)]:
        raise ValueError('Unexpected time check.')
    fine, coarse = fine_rows[1], rows[0]
    fields = ['purity','recovery','product_kg_s','omega_rad_s','neutral_drive_w','slip_w']
    errors = {k:abs(coarse[k]-fine[k])/abs(fine[k]) for k in fields}
    change = abs(derive(coarse)['birth_w']-derive(fine)['birth_w'])
    spatial_pass = max(errors.values()) < .01 and change < max(1e-12,.01*abs(derive(fine)['birth_w']))
    time_pass = all(abs(fine_rows[0][k]-fine[k])/abs(fine[k]) < .01 for k in fields)
    time_pass &= abs(derive(fine_rows[0])['birth_w']-derive(fine)['birth_w']) < max(1e-12,.01*abs(derive(fine)['birth_w']))
    balance_pass = all(max(r[k] for k in ('species_error','momentum_error','energy_error')) < 1e-10 and r['numerical_fraction'] < .01 for r in rows+fine_rows)
    result.update(status='MATCHED_CURRENT_CANDIDATE_PASS' if spatial_pass and time_pass and balance_pass else 'MATCHED_CURRENT_CANDIDATE_LIMIT',
                  spatial_errors=errors,birth_change_w=change,spatial_pass=spatial_pass,time_pass=time_pass,
                  balances_passed=balance_pass,finest=dict(**fine,**derive(fine)),qualified=False,app_integration_allowed=False)
    receipt.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k != 'sha256'},indent=2))


if __name__ == '__main__':
    run()

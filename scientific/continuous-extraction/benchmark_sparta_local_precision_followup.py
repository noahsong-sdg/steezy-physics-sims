"""Fixed additional independent keys for the retained local precision failure."""
import hashlib
import json
import subprocess
from benchmark_sparta_local_precision import ROOT, OUT as PRIOR
from benchmark_sparta_collisional import SOURCE, EXE

OUT=ROOT/'output/graduate-sparta-local-precision-followup-20261130'

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    prior=json.loads((PRIOR/'run-manifest.json').read_text())
    revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=SOURCE,text=True).strip()
    digest=hashlib.sha256(EXE.read_bytes()).hexdigest()
    if revision!=prior['source_revision'] or digest!=prior['executable_sha256']:
        raise SystemExit('Native identity changed.')
    for name in ('li.species','li-a1.0.vss'):
        (OUT/name).write_bytes((PRIOR/name).read_bytes())
    base=next(r for r in prior['runs'] if (r['setting'],r['eta'],r['key'])==(3,1.,1))
    template=ROOT/base['directory']/'in.cylinder';lines=template.read_text().splitlines()
    if lines.count('seed 1')!=1: raise ValueError('Unexpected seed template.')
    manifest={'source_revision':revision,'executable_sha256':digest,'template':str(template.relative_to(ROOT)),
              'template_sha256':hashlib.sha256(template.read_bytes()).hexdigest(),'runs':[]}
    for key in range(9,33):
        directory=OUT/f'k{key}';directory.mkdir(exist_ok=True)
        (directory/'in.cylinder').write_text('\n'.join(f'seed {key}' if line=='seed 1' else line for line in lines)+'\n')
        with (directory/'screen.log').open('w') as screen,(directory/'performance.log').open('w') as performance:
            result=subprocess.run(['/usr/bin/time','-l',str(EXE),'-in','in.cylinder','-log','solver.log'],cwd=directory,stdout=screen,stderr=performance)
        manifest['runs'].append({**base,'key':key,'returncode':result.returncode,'directory':str(directory.relative_to(ROOT))})
        (OUT/'run-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
        if result.returncode: raise SystemExit(f'Inspect retained follow-up failure: {directory}')
    print('Completed all 24 fixed follow-up runs.')

if __name__=='__main__': main()

"""Run larger local populations from exactly checked native input templates."""
import hashlib
import json
import math
import subprocess
from benchmark_sparta_local import OUT as TEMPLATE, ETAS
from benchmark_sparta_collisional import ROOT, SOURCE, EXE, MASS, K, TEMP, RADIUS, LENGTH, rate

OUT=ROOT/'output/graduate-sparta-local-precision-20261130'
SETTINGS=((122880,160,80,24),(122880,320,80,24),(491520,320,80,24),(491520,320,160,48))

def input_text(template,n,steps,nz,nr,key,density):
    old_fnum=density*2*math.pi*RADIUS*LENGTH/30720
    replacements={
        'seed 1':f'seed {key}',
        'create_grid 80 24 1':f'create_grid {nz} {nr} 1',
        f'global nrho {density:.17e} fnum {old_fnum:.17e}':f'global nrho {density:.17e} fnum {density*2*math.pi*RADIUS*LENGTH/n:.17e}',
        'create_particles gas n 30720':f'create_particles gas n {n}',
        'stats 20':f'stats {steps//4}',
        f'timestep {RADIUS/math.sqrt(K*TEMP/MASS)/80:.17e}':f'timestep {RADIUS/math.sqrt(K*TEMP/MASS)/steps:.17e}',
        'run 80':f'run {steps}'}
    lines=template.splitlines()
    for old in replacements:
        if lines.count(old)!=1: raise ValueError(f'Unexpected template command: {old}')
    return '\n'.join(replacements.get(line,line) for line in lines)+'\n'

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    identity=json.loads((TEMPLATE/'run-manifest.json').read_text())
    revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=SOURCE,text=True).strip()
    digest=hashlib.sha256(EXE.read_bytes()).hexdigest()
    if revision!=identity['source_revision'] or digest!=identity['executable_sha256']:
        raise SystemExit('Native source or executable changed.')
    for name in ('li.species','li-a1.0.vss'):
        (OUT/name).write_bytes((TEMPLATE/name).read_bytes())
    manifest={'source_revision':revision,'executable_sha256':digest,'runs':[],'template_sha256':{}}
    sigma=math.sqrt(K*TEMP/MASS)
    for setting,(n,steps,nz,nr) in enumerate(SETTINGS):
        for eta in ETAS:
            density=(eta if eta else 1.)*sigma/(rate(sigma,1.)*RADIUS)
            template=TEMPLATE/f's0-e{eta}-k1/in.cylinder'
            manifest['template_sha256'][str(template.relative_to(ROOT))]=hashlib.sha256(template.read_bytes()).hexdigest()
            for key in range(1,9):
                directory=OUT/f's{setting}-e{eta}-k{key}';directory.mkdir(exist_ok=True)
                (directory/'in.cylinder').write_text(input_text(template.read_text(),n,steps,nz,nr,key,density))
                with (directory/'screen.log').open('w') as screen,(directory/'performance.log').open('w') as performance:
                    result=subprocess.run(['/usr/bin/time','-l',str(EXE),'-in','in.cylinder','-log','solver.log'],cwd=directory,stdout=screen,stderr=performance)
                manifest['runs'].append({'setting':setting,'eta':eta,'key':key,'particles':n,'steps':steps,'axial_cells':nz,
                    'radial_cells':nr,'initial_physical_number':density*math.pi*RADIUS**2*LENGTH,
                    'returncode':result.returncode,'directory':str(directory.relative_to(ROOT))})
                (OUT/'run-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
                if result.returncode: raise SystemExit(f'Inspect retained precision failure: {directory}')
        print(f'Completed precision setting {setting}',flush=True)

if __name__=='__main__': main()

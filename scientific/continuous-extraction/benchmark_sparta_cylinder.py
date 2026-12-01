"""Run the declared independent native collisionless cylinder campaign."""
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-sparta-cylinder-20261130'
SOURCE=Path(os.environ.get('SPARTA_ROOT', '/Users/noahs/Developer/sparta'))
EXE=Path(os.environ.get('SPARTA_EXE', str(SOURCE/'build-native/src/spa_serial')))

def main():
    mass=7*1.66053906660e-27;k=1.380649e-23;t=500.;radius=.12;length=.8
    sigma=math.sqrt(k*t/mass);duration=radius/sigma;volume=math.pi*radius**2*length
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/'li.species').write_text(f'Li 7 {mass:.17e} 0 0 0 0 0 1 0\n')
    metadata={'source_revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=SOURCE,text=True).strip(),
              'executable':str(EXE),'executable_sha256':hashlib.sha256(EXE.read_bytes()).hexdigest(),
              'source_dirty':bool(subprocess.check_output(['git','status','--porcelain'],cwd=SOURCE,text=True).strip()),
              'mass_kg':mass,'boltzmann_j_k':k,'temperature_k':t,'radius_m':radius,'length_m':length,
              'thermal_speed_m_s':sigma,'duration_s':duration,'runs':[]}
    for n in (16384,65536):
        for steps in (40,80):
            for key in range(1,5):
                directory=OUT/f'n{n}-s{steps}-k{key}';directory.mkdir(exist_ok=True)
                input_text=f'''seed {key}
units si
dimension 2
global gridcut 0.0
boundary o ao p
create_box 0 {length} 0 {radius} -0.5 0.5
create_grid 80 24 1
global nrho 1 fnum {volume/n:.17e}
species ../li.species Li
mixture gas Li vstream 0 0 0 temp {t}
create_particles gas n {n}
collide none
compute energy reduce sum ke
stats {steps}
stats_style step np c_energy
stats_modify format float %.17g
timestep {duration/steps:.17e}
run {steps}
'''
                (directory/'in.cylinder').write_text(input_text)
                with (directory/'screen.log').open('w') as screen,(directory/'performance.log').open('w') as performance:
                    completed=subprocess.run(['/usr/bin/time','-l',str(EXE),'-in','in.cylinder','-log','solver.log'],
                                             cwd=directory,stdout=screen,stderr=performance)
                metadata['runs'].append({'particles':n,'steps':steps,'key':key,'returncode':completed.returncode,'directory':str(directory.relative_to(ROOT))})
                (OUT/'run-manifest.json').write_text(json.dumps(metadata,indent=2)+'\n')
                if completed.returncode:
                    raise SystemExit(f'SPARTA failed in {directory}. Inspect the retained logs.')
    print(f'Completed {len(metadata["runs"])} native SPARTA runs.')

if __name__=='__main__': main()

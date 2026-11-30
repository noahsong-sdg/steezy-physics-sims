"""Native radial-weighting campaign with physical inventory observables."""
import hashlib
import itertools
import json
import math
import subprocess
from benchmark_sparta_collisional import ROOT, SOURCE, EXE, MASS, K, TEMP, RADIUS, LENGTH, rate

OUT=ROOT/'output/graduate-sparta-weighting-20261130'
SETTINGS=((30720,80,80,24),(30720,160,80,24),(122880,160,80,24),(122880,160,160,48))
CASES=((0.,1.),)+tuple(itertools.product((.1,1.,10.),(1.,1.5,2.)))

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    prior=json.loads((ROOT/'output/graduate-sparta-collisional-20261130/run-manifest.json').read_text())
    revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=SOURCE,text=True).strip()
    executable_hash=hashlib.sha256(EXE.read_bytes()).hexdigest()
    if revision!=prior['source_revision'] or executable_hash!=prior['executable_sha256']:
        raise SystemExit('Native identity changed.')
    for name in ('li.species','li-a1.0.vss','li-a1.5.vss','li-a2.0.vss'):
        (OUT/name).write_bytes((ROOT/'output/graduate-sparta-collisional-20261130'/name).read_bytes())
    manifest={'source_revision':revision,'executable_sha256':executable_hash,'runs':[]}
    sigma=math.sqrt(K*TEMP/MASS);duration=RADIUS/sigma;volume=math.pi*RADIUS**2*LENGTH
    for setting,(n,steps,nz,nr) in enumerate(SETTINGS):
        for eta,alpha in CASES:
            density=(eta if eta else 1.)*sigma/(rate(sigma,1.)*RADIUS)
            fnum=density*2*math.pi*RADIUS*LENGTH/n
            for key in range(1,5):
                directory=OUT/f's{setting}-e{eta}-a{alpha}-k{key}'
                directory.mkdir(exist_ok=True)
                collision='collide none' if eta==0 else f'collide vss gas ../li-a{alpha}.vss\ncollide_modify scheme mcf partners random'
                text=f'''seed {key}
units si
dimension 2
global gridcut 0.0
boundary o ao p
create_box 0 {LENGTH} 0 {RADIUS} -0.5 0.5
create_grid {nz} {nr} 1
global weight cell radius/only
global nrho {density:.17e} fnum {fnum:.17e}
species ../li.species Li
mixture gas Li vstream 0 0 0 temp {TEMP}
create_particles gas n {n}
{collision}
compute gasprops grid all gas nrho kerho
compute geometry property/grid all vol
variable atoms grid c_gasprops[1]*c_geometry
variable energy grid c_gasprops[2]*c_geometry
compute inventory reduce sum v_atoms v_energy
stats {steps}
stats_style step np c_inventory[1] c_inventory[2]
stats_modify format float %.17g
timestep {duration/steps:.17e}
run {steps}
'''
                (directory/'in.cylinder').write_text(text)
                with (directory/'screen.log').open('w') as screen,(directory/'performance.log').open('w') as performance:
                    result=subprocess.run(['/usr/bin/time','-l',str(EXE),'-in','in.cylinder','-log','solver.log'],cwd=directory,stdout=screen,stderr=performance)
                manifest['runs'].append({'setting':setting,'eta':eta,'alpha':alpha,'key':key,'particles':n,'steps':steps,
                    'axial_cells':nz,'radial_cells':nr,'initial_density_m3':density,'initial_physical_number':density*volume,
                    'fnum':fnum,'returncode':result.returncode,'directory':str(directory.relative_to(ROOT))})
                (OUT/'run-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
                if result.returncode: raise SystemExit(f'Inspect retained failure: {directory}')
        print(f'Completed setting {setting}',flush=True)

if __name__=='__main__': main()

"""Measure weighted radial inventory and directional kinetic-energy moments."""
import hashlib
import json
import math
import subprocess
from benchmark_sparta_weighting import ROOT, OUT as PRIOR, SETTINGS
from benchmark_sparta_collisional import SOURCE, EXE, MASS, K, TEMP, RADIUS, LENGTH, rate

OUT=ROOT/'output/graduate-sparta-local-20261130'
ETAS=(0.,1.,10.)

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    identity=json.loads((PRIOR/'run-manifest.json').read_text())
    revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=SOURCE,text=True).strip()
    digest=hashlib.sha256(EXE.read_bytes()).hexdigest()
    if revision!=identity['source_revision'] or digest!=identity['executable_sha256']:
        raise SystemExit('Native source or executable changed.')
    for name in ('li.species','li-a1.0.vss'):
        (OUT/name).write_bytes((PRIOR/name).read_bytes())
    manifest={'source_revision':revision,'executable_sha256':digest,'runs':[]}
    sigma=math.sqrt(K*TEMP/MASS);duration=RADIUS/sigma
    for setting,(n,steps,nz,nr) in enumerate(SETTINGS):
        for eta in ETAS:
            density=(eta if eta else 1.)*sigma/(rate(sigma,1.)*RADIUS)
            number=density*math.pi*RADIUS**2*LENGTH
            for key in range(1,5):
                directory=OUT/f's{setting}-e{eta}-k{key}';directory.mkdir(exist_ok=True)
                collision='collide none' if eta==0 else 'collide vss gas ../li-a1.0.vss\ncollide_modify scheme mcf partners random'
                commands=[];variables=[]
                for b in range(4):
                    lo=RADIUS*b/4;hi=RADIUS*(b+1)/4
                    commands.extend([f'variable mask{b} grid "((cylo+cyhi)/2>={lo:.17e})&&((cylo+cyhi)/2<{hi:.17e})"',
                        f'variable number{b} grid c_props[2]*c_geometry*v_mask{b}',
                        f'variable axial{b} grid {MASS/2:.17e}*c_props[2]*c_props[3]*c_geometry*v_mask{b}',
                        f'variable transverse{b} grid {MASS/2:.17e}*c_props[2]*(c_props[4]+c_props[5])*c_geometry*v_mask{b}'])
                    variables.extend(f'v_{field}{b}' for field in ('number','axial','transverse'))
                commands.extend(['variable empty grid c_props[1]==0','variable low grid c_props[1]<2',
                                 'variable axis grid c_props[1]*(cylo==0)'])
                variables.extend(('v_empty','v_low','v_axis'))
                extra='\n'.join(commands);reduce=' '.join(variables)
                fields=' '.join(f'c_local[{i}]' for i in range(1,16))
                text=f'''seed {key}
units si
dimension 2
global gridcut 0.0
boundary o ao p
create_box 0 {LENGTH} 0 {RADIUS} -0.5 0.5
create_grid {nz} {nr} 1
global weight cell radius/only
global nrho {density:.17e} fnum {density*2*math.pi*RADIUS*LENGTH/n:.17e}
species ../li.species Li
mixture gas Li vstream 0 0 0 temp {TEMP}
create_particles gas n {n}
{collision}
compute props grid all gas n nrho usq vsq wsq
compute geometry property/grid all vol
{extra}
compute local reduce sum {reduce}
stats {steps//4}
stats_style step np {fields}
stats_modify format float %.17g
timestep {duration/steps:.17e}
run {steps}
'''
                (directory/'in.cylinder').write_text(text)
                with (directory/'screen.log').open('w') as screen,(directory/'performance.log').open('w') as performance:
                    result=subprocess.run(['/usr/bin/time','-l',str(EXE),'-in','in.cylinder','-log','solver.log'],cwd=directory,stdout=screen,stderr=performance)
                manifest['runs'].append({'setting':setting,'eta':eta,'key':key,'particles':n,'steps':steps,'axial_cells':nz,
                    'radial_cells':nr,'initial_physical_number':number,'returncode':result.returncode,'directory':str(directory.relative_to(ROOT))})
                (OUT/'run-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
                if result.returncode: raise SystemExit(f'Inspect retained local run failure: {directory}')
        print(f'Completed local setting {setting}',flush=True)

if __name__=='__main__': main()

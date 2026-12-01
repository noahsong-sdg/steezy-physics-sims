"""Matched conditional VSS inputs and staged native SPARTA runs."""
import csv
import hashlib
import json
import math
from pathlib import Path
import subprocess
from scipy.special import gamma
from benchmark_sparta_cylinder import ROOT,SOURCE,EXE

OUT=ROOT/'output/graduate-sparta-collisional-20261130'
SETTINGS=((16384,80,80,24),(16384,160,80,24),(16384,160,160,48),(65536,160,160,48))
MASS=7*1.66053906660e-27
K=1.380649e-23
TEMP=500.
OMEGA=.863
RADIUS=.12
LENGTH=.8

def coefficient(alpha):
    a2=4*alpha/((alpha+1)*(alpha+2))
    return 1.25*math.sqrt(MASS*math.pi*K*TEMP)/(3.14e-8*TEMP**OMEGA*a2*gamma(4.5-OMEGA))

def diameter(alpha): return math.sqrt(coefficient(alpha)*gamma(2.5-OMEGA)/math.pi)

def rate(g,alpha):
    return math.pi*diameter(alpha)**2*(4*K*TEMP/MASS)**(OMEGA-.5)*g**(2-2*OMEGA)/gamma(2.5-OMEGA)

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    identity=json.loads((ROOT/'output/graduate-sparta-cylinder-20261130/run-manifest.json').read_text())
    revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=SOURCE,text=True).strip()
    executable_hash=hashlib.sha256(EXE.read_bytes()).hexdigest()
    if revision!=identity['source_revision'] or executable_hash!=identity['executable_sha256']:
        raise SystemExit('SPARTA identity differs from the qualified collisionless build.')
    errors=[]
    reference=ROOT/'output/graduate-neutral-collision-law-20261130/results.csv'
    with reference.open() as stream:
        for row in csv.DictReader(stream):
            t=float(row['temperature_k']);alpha=float(row['alpha']);g=math.sqrt(4*K*t/MASS)
            errors.append(abs(rate(g,alpha)/float(row['rate_m3_s'])-1))
    if len(errors)!=12 or max(errors)>=1e-12: raise SystemExit('SPARTA/Rust rate preflight failed.')
    (OUT/'li.species').write_text(f'Li 7 {MASS:.17e} 0 0 0 0 0 1 0\n')
    for alpha in (1.,1.5,2.):
        (OUT/f'li-a{alpha}.vss').write_text(f'Li {diameter(alpha):.17e} {OMEGA} {TEMP} {alpha}\n')
    sigma=math.sqrt(K*TEMP/MASS);duration=RADIUS/sigma;volume=math.pi*RADIUS**2*LENGTH
    metadata={'source_revision':revision,'executable_sha256':executable_hash,'max_rate_preflight_relative_error':max(errors),
              'rate_reference_sha256':hashlib.sha256(reference.read_bytes()).hexdigest(),
              'isotropic_thermal_rate_m3_s':rate(sigma,1.),'thermal_speed_m_s':sigma,'duration_s':duration,
              'mass_kg':MASS,'temperature_k':TEMP,'boltzmann_j_k':K,'radius_m':RADIUS,'length_m':LENGTH,'runs':[]}
    for setting,(n,steps,nz,nr) in enumerate(SETTINGS):
        for eta in (.1,1.,3.,10.):
            density=eta*sigma/(rate(sigma,1.)*RADIUS)
            for alpha in (1.,1.5,2.):
                for key in range(1,5):
                    directory=OUT/f's{setting}-e{eta}-a{alpha}-k{key}';directory.mkdir(exist_ok=True)
                    text=f'''seed {key}
units si
dimension 2
global gridcut 0.0
boundary o ao p
create_box 0 {LENGTH} 0 {RADIUS} -0.5 0.5
create_grid {nz} {nr} 1
global nrho {density:.17e} fnum {density*volume/n:.17e}
species ../li.species Li
mixture gas Li vstream 0 0 0 temp {TEMP}
create_particles gas n {n}
collide vss gas ../li-a{alpha}.vss
collide_modify scheme mcf partners random
compute energy reduce sum ke
stats {steps}
stats_style step np c_energy
stats_modify format float %.17g
timestep {duration/steps:.17e}
run {steps}
'''
                    (directory/'in.cylinder').write_text(text)
                    with (directory/'screen.log').open('w') as screen,(directory/'performance.log').open('w') as performance:
                        completed=subprocess.run(['/usr/bin/time','-l',str(EXE),'-in','in.cylinder','-log','solver.log'],cwd=directory,stdout=screen,stderr=performance)
                    metadata['runs'].append({'setting':setting,'particles':n,'steps':steps,'axial_cells':nz,'radial_cells':nr,
                        'eta':eta,'alpha':alpha,'key':key,'initial_density_m3':density,'initial_pressure_pa':density*K*TEMP,
                        'returncode':completed.returncode,'directory':str(directory.relative_to(ROOT))})
                    (OUT/'run-manifest.json').write_text(json.dumps(metadata,indent=2)+'\n')
                    if completed.returncode: raise SystemExit(f'SPARTA failed in {directory}. Inspect retained logs.')
    print(f'Completed {len(metadata["runs"])} matched collisional runs.')

if __name__=='__main__': main()

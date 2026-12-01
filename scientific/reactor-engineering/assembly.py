"""Declared assembly transport scenario using the installed OpenMC solver.

Geometry is CSG in cm. Dimensions are explicit scenario inputs, not inferred CAD.
Dose is an ICRP-116 ISO fluence response averaged over a void annulus.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import sys
import numpy as np
import openmc

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts/salamander'))
from beam_target import model, XS, STACK


def build(snapshot,output,backing,particles,seed):
    output=Path(output)
    source=model(snapshot,output/'baseline',backing,particles,seed)
    baseline=output/'baseline'
    original=openmc.Model.from_xml(baseline/'geometry.xml',baseline/'materials.xml',baseline/'settings.xml',baseline/'tallies.xml')
    film,metal=list(original.materials)
    electrode=openmc.Material(name='Scenario copper electrodes');electrode.add_element('Cu',1);electrode.set_density('g/cm3',8.96)
    water=openmc.Material(name='Scenario water coolant');water.add_nuclide('H1',2);water.add_element('O',1);water.set_density('g/cm3',.997);water.add_s_alpha_beta('c_H_in_H2O')
    for material in [electrode,water]: material.temperature=293.15
    materials=openmc.Materials([film,metal,electrode,water]);materials.cross_sections=str(XS)
    def cylinder(radius): return openmc.ZCylinder(r=radius*100)
    def slab(low,high): return +openmc.ZPlane(z0=low*100)&-openmc.ZPlane(z0=high*100)
    radius=.07
    if source['radiusM']>radius: raise ValueError('Source disk extends outside the declared target.')
    thickness=source['target']['filmThicknessM'];end=thickness+source['target']['backingThicknessM']
    world=openmc.Sphere(r=60,boundary_type='vacuum')
    cells=[]
    def cell(name,material,region):
        value=openmc.Cell(name=name,fill=material,region=region);cells.append(value);return value
    target=cylinder(radius)
    cell('film',film,-target&slab(0,thickness))
    cell('backing',metal,-target&slab(thickness,end))
    cell('holder',metal,+target&-cylinder(.09)&slab(0,end))
    # Match the declared 10 mm diameter × 2 m coolant volume, not its detailed routing.
    coolant_depth=(math.pi*.01**2/4*2)/(math.pi*radius**2)
    cell('coolant',water,-target&slab(end,end+coolant_depth))
    vessel=(+cylinder(.095)&-cylinder(.1)&slab(-.3,.08)) | (-cylinder(.1)&(slab(-.305,-.3)|slab(.08,.085)))
    cell('vessel',metal,vessel)
    shield=(+cylinder(.14)&-cylinder(.2)&slab(-.35,.12)) | (-cylinder(.2)&(slab(-.36,-.35)|slab(.12,.13)))
    cell('shield',metal,shield)
    for start in [-.18,-.12,-.06]: cell('electrode',electrode,+cylinder(.065)&-cylinder(.085)&slab(start,start+.005))
    dose_region=+cylinder(.25)&-cylinder(.3)&slab(-.05,.05)
    detector=cell('dose annulus',None,dose_region)
    occupied=cells[0].region
    for item in cells[1:]: occupied=occupied|item.region
    cell('remaining void',None,-world&~occupied)
    geometry=openmc.Geometry(cells)
    settings=original.settings;settings.batches=20;settings.statepoint={'batches':[20]}
    settings.particles=particles;settings.seed=seed
    tallies=openmc.Tallies()
    heating=openmc.Tally(name='assembly heating');heating.filters=[openmc.CellFilter([c for c in cells if c.fill is not None])];heating.scores=['heating'];tallies.append(heating)
    damage=openmc.Tally(name='damage energy');damage.filters=[openmc.CellFilter([c for c in cells if c.fill is not None])];damage.scores=['damage-energy'];tallies.append(damage)
    leakage=openmc.Tally(name='escaping energy');leakage.filters=[openmc.SurfaceFilter([world]),openmc.ParticleFilter(['neutron','photon']),openmc.EnergyFunctionFilter([0,1e9],[0,1e9])];leakage.scores=['current'];leakage.estimator='analog';tallies.append(leakage)
    for particle in ['neutron','photon']:
        energy,coefficient=openmc.data.dose_coefficients(particle,'ISO')
        dose=openmc.Tally(name=particle+' dose');dose.filters=[openmc.CellFilter([detector]),openmc.ParticleFilter([particle]),openmc.EnergyFunctionFilter(energy,coefficient)];dose.scores=['flux'];tallies.append(dose)
        low=openmc.Tally(name=particle+' below dose data');low.filters=[openmc.CellFilter([detector]),openmc.ParticleFilter([particle]),openmc.EnergyFilter([0,float(energy[0])])];low.scores=['flux'];tallies.append(low)
    openmc.Model(geometry,materials,settings,tallies).export_to_xml(output)
    inputs=dict(backing=backing,seed=seed,particlesPerBatch=particles,batches=20,targetRadiusM=radius,
                doseVolumeCm3=math.pi*(30**2-25**2)*10,sourceRateS=source['result']['neutronRateS'],
                sourceSHA256=hashlib.sha256(Path(snapshot).read_bytes()).hexdigest(),
                codeSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                scope='Declared assembly CSG; vessel, holder and shield use the selected backing material. Coolant routing is homogenized. Isotropic mean-energy source; local electron deposition. No ion transport or activation feedback.')
    (output/'assembly-input.json').write_text(json.dumps(inputs,indent=2)+'\n')
    return inputs


def results(output):
    output=Path(output);inputs=json.loads((output/'assembly-input.json').read_text());rate=inputs['sourceRateS'];ev_j=1.602176634e-19
    with openmc.StatePoint(output/'statepoint.20.h5') as state:
        heating=state.get_tally(name='assembly heating')
        cells=openmc.Geometry.from_xml(output/'geometry.xml',materials=output/'materials.xml').get_all_cells()
        cell_ids=heating.filters[0].bins
        deposits=[dict(cell=cells[int(cid)].name,meanW=float(mean)*rate*ev_j,stdErrorW=float(error)*rate*ev_j)
                  for cid,mean,error in zip(cell_ids,heating.mean.ravel(),heating.std_dev.ravel())]
        leakage=state.get_tally(name='escaping energy')
        dose={}
        for particle in ['neutron','photon']:
            tally=state.get_tally(name=particle+' dose');low=state.get_tally(name=particle+' below dose data')
            scale=rate/inputs['doseVolumeCm3']*1e-12
            dose[particle]=dict(meanSvS=float(tally.mean.sum())*scale,stdErrorSvS=float(tally.std_dev.sum())*scale,
                                belowDataFluxCm2S=float(low.mean.sum())*rate/inputs['doseVolumeCm3'])
        result=dict(schemaVersion=1,qualified=False,inputs=inputs,deposition=deposits,dose=dose,
                    escapedW=float(leakage.mean.sum())*rate*ev_j,
                    escapedConservativeSEW=float(leakage.std_dev.sum())*rate*ev_j,
                    damageEnergyEVPerSource=state.get_tally(name='damage energy').mean.ravel().tolist(),
                    scope='Unqualified assembly scenario. Dose is a void-annulus average with ICRP-116 ISO coefficients. Below-data fluence is reported separately. No occupancy or complete nuclear-Q energy closure.')
    (output/'summary.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('snapshot');p.add_argument('output');p.add_argument('--backing',choices=['copper','stainless316'],required=True);p.add_argument('--particles',type=int,default=500);p.add_argument('--seed',type=int,default=101);p.add_argument('--run',action='store_true')
    args=p.parse_args();directory=Path(args.output)
    if directory.exists(): raise FileExistsError(directory)
    build(args.snapshot,directory,args.backing,args.particles,args.seed)
    if args.run:
        os.environ['OPENMC_CROSS_SECTIONS']=str(XS)
        import subprocess
        binary=STACK/'cardinal/install/bin/openmc'
        with (directory/'run.log').open('w') as log:
            subprocess.run([str(binary),'-s','1','-g'],cwd=directory,check=True,stdout=log,stderr=subprocess.STDOUT)
        print(json.dumps(results(directory),indent=2))

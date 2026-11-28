"""Native independent weight-window control on a simple steel transmission slab."""
import json
import os
from pathlib import Path
import subprocess
import numpy as np
import openmc
from published import XS,EXE


def run(directory,windows,seed):
    directory=Path(directory).resolve()
    if directory.exists():raise FileExistsError(directory)
    directory.mkdir();openmc.reset_auto_ids()
    steel=openmc.Material();steel.add_nuclide('Fe56',1);steel.set_density('g/cm3',7.9)
    materials=openmc.Materials([steel]);materials.cross_sections=str(XS)
    back=openmc.ZPlane(z0=10,boundary_type='vacuum');front=openmc.ZPlane(z0=0,boundary_type='vacuum')
    region=+front&-back
    for axis in [openmc.XPlane,openmc.YPlane]:region=region&+axis(-10,boundary_type='vacuum')&-axis(10,boundary_type='vacuum')
    model=openmc.Model();model.materials=materials;model.geometry=openmc.Geometry([openmc.Cell(fill=steel,region=region)])
    settings=openmc.Settings();settings.run_mode='fixed source';settings.batches=40;settings.particles=2500;settings.seed=seed
    settings.source=openmc.IndependentSource(space=openmc.stats.Point((0,0,.001)),angle=openmc.stats.Monodirectional((0,0,1)),energy=openmc.stats.Discrete([14.1e6],[1]))
    if windows:
        mesh=openmc.RegularMesh();mesh.lower_left=(-10,-10,0);mesh.upper_right=(10,10,10);mesh.dimension=(1,1,10)
        lower=.25*np.exp(-np.arange(10)/2)
        settings.weight_windows=[openmc.WeightWindows(mesh,lower,upper_bound_ratio=5,energy_bounds=[0,20e6],particle_type='neutron')]
    settings.output={'tallies':False};model.settings=settings
    tally=openmc.Tally(name='forward current');tally.filters=[openmc.SurfaceFilter([back])];tally.scores=['current'];model.tallies=openmc.Tallies([tally]);model.export_to_xml(directory)
    with (directory/'run.log').open('w') as log:
        subprocess.run([EXE,'-s','1'],cwd=directory,env=dict(os.environ,OPENMC_CROSS_SECTIONS=str(XS),FI_PROVIDER='tcp',OMP_NUM_THREADS='1'),stdout=log,stderr=subprocess.STDOUT,check=True)
    with openmc.StatePoint(directory/'statepoint.40.h5') as state:
        t=state.get_tally(name='forward current');return dict(windows=windows,seed=seed,mean=float(t.mean.ravel()[0]),standardError=float(t.std_dev.ravel()[0]))


def comparison(rows):
    base=rows[0]
    for row in rows[1:]:row['fiveSEConsistencyPassed']=bool(abs(row['mean']-base['mean'])<=5*np.hypot(row['standardError'],base['standardError']))
    return dict(qualified=False,records=rows,interpretation='Simple-slab variance-reduction control only; does not establish rare-tail convergence in the streaming experiment.')


if __name__=='__main__':
    import sys
    root=Path(sys.argv[1]);rows=[run(root/f'window-control-{seed}',enabled,seed) for enabled,seed in [(False,3101),(True,3201),(True,3301)]]
    (root/'window-control.json').write_text(json.dumps(comparison(rows),indent=2)+'\n')

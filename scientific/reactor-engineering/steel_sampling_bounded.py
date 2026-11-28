"""Limit variance-reduction focus to the detector corridor, not the whole room."""
import argparse
import json
from pathlib import Path
import numpy as np
import openmc
from steel_sampling import build as original_build,depth_factors
from official_fng import sha


def bounded_factors(mesh,energy_bins,length_cm):
    # Detector group 1 ends at y=91.65 cm. Keep the focus depth at 90 cm.
    x=(mesh.x_grid[:-1]+mesh.x_grid[1:])/2
    y=(mesh.y_grid[:-1]+mesh.y_grid[1:])/2
    z=(mesh.z_grid[:-1]+mesh.z_grid[1:])/2
    radius=np.hypot(x[:,None,None],z[None,None,:])
    depth=np.clip(y[None,:,None]-20-radius,0,70)
    return np.broadcast_to(np.exp(-depth[:,:,:,None]/length_cm),(*mesh.dimension,energy_bins))


def build(archive,directory,particles,seed,length_cm=6):
    directory=Path(directory).resolve();original_build(archive,directory,particles,seed,length_cm)
    settings=openmc.Settings.from_xml(directory/'settings.xml')
    for w in settings.weight_windows:
        correction=bounded_factors(w.mesh,w.num_energy_bins,length_cm)/depth_factors(w.mesh,w.num_energy_bins,length_cm)
        w.lower_ww_bounds=w.lower_ww_bounds*correction;w.upper_ww_bounds=w.upper_ww_bounds*correction
    settings.export_to_xml(directory/'settings.xml');path=directory/'official-model.json';record=json.loads(path.read_text())
    record['changes'].append('Replace depth multiplier with exp(-clip(y-20-hypot(x,z),0,70)/L), coordinates in cm')
    record['inputSHA256'][str(Path(__file__).resolve())]=sha(__file__)
    record['xmlSHA256']['settings.xml']=sha(directory/'settings.xml');path.write_text(json.dumps(record,indent=2)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive');p.add_argument('directory');p.add_argument('--particles',type=int,default=6250);p.add_argument('--seed',type=int,default=1401);a=p.parse_args();build(a.archive,a.directory,a.particles,a.seed)

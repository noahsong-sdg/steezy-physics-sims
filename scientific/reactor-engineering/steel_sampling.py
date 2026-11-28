"""Depth-focused variance-reduction trial; unchanged source and transport physics."""
import argparse
import json
from pathlib import Path
import numpy as np
import openmc
from official_fng import prepare,sha


def depth_factors(mesh,energy_bins,length_cm):
    if not np.isfinite(length_cm) or length_cm<=0:raise ValueError('Supply positive depth scale in cm.')
    y=(mesh.y_grid[:-1]+mesh.y_grid[1:])/2
    return np.broadcast_to(np.exp(-np.maximum(y-20,0)/length_cm)[None,:,None,None],(*mesh.dimension,energy_bins))


def build(archive,directory,particles,seed,length_cm):
    directory=Path(directory).resolve();prepare(archive,directory,particles,seed)
    settings=openmc.Settings.from_xml(directory/'settings.xml')
    for windows in settings.weight_windows:
        factor=depth_factors(windows.mesh,windows.num_energy_bins,length_cm)
        windows.lower_ww_bounds=windows.lower_ww_bounds*factor
        windows.upper_ww_bounds=windows.upper_ww_bounds*factor
    settings.export_to_xml(directory/'settings.xml')
    manifest=directory/'official-model.json';record=json.loads(manifest.read_text())
    record['changes'].append(f'Depth weight-window multiplier exp(-max(y-20,0)/{length_cm}) with y in cm')
    record['inputSHA256'][str(Path(__file__).resolve())]=sha(__file__)
    record['xmlSHA256']['settings.xml']=sha(directory/'settings.xml')
    record['varianceReductionOnly']=True
    manifest.write_text(json.dumps(record,indent=2)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ['archive','directory']:p.add_argument(k)
    p.add_argument('--particles',type=int,default=6250);p.add_argument('--seed',type=int,default=1101);p.add_argument('--length-cm',type=float,default=12)
    a=p.parse_args();build(a.archive,a.directory,a.particles,a.seed,a.length_cm)

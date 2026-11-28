"""Depth-resolved neutron spectra for fixed-source inventory calculations.

Native geometry uses cm. Flux is n/(cm² s). Keep empty spectrum bins explicit;
an empty Monte Carlo bin is not proof of zero physical flux.
"""
import argparse
import json
from pathlib import Path
import numpy as np
import openmc
from beam_target import run
from radiation_accounting import sha


def energy_edges(source, refinement):
    edges=np.asarray(openmc.mgxs.GROUP_STRUCTURES['CCFE-709'])
    for _ in range(refinement-1):
        edges=np.sort(np.r_[edges,np.sqrt(edges[:-1]*edges[1:])])
    birth=np.array([b['energyEV'] for b in source['bins']])
    return np.unique(np.r_[edges,birth*(1-1e-8),birth*(1+1e-8)])


def prepare(parent,directory,depth=8,refinement=1,particles=100000,seed=101):
    if depth not in [4,8,16,32] or refinement not in [1,2,3]:
        raise ValueError('Select a supported depth mesh and energy refinement.')
    parent,directory=Path(parent),Path(directory)
    directory.mkdir(exist_ok=False)
    source=json.loads((parent/'source.json').read_text())
    openmc.reset_auto_ids()
    model=openmc.Model.from_xml(parent/'geometry.xml',parent/'materials.xml',parent/'settings.xml',parent/'tallies.xml')
    model.settings.particles,model.settings.seed=particles,seed
    model.tallies=openmc.Tallies()
    radius=source['radiusM']*100;film=source['target']['filmThicknessM']*100
    end=film+source['target']['backingThicknessM']*100
    mesh=openmc.RectilinearMesh()
    mesh.x_grid=mesh.y_grid=[-radius,radius]
    mesh.z_grid=np.r_[np.linspace(0,film,depth+1),np.linspace(film,end,depth+1)[1:]]
    energies=energy_edges(source,refinement)
    tally=openmc.Tally(name='activation_spectrum')
    tally.filters=[openmc.MeshFilter(mesh),openmc.EnergyFilter(energies),openmc.ParticleFilter(['neutron'])]
    tally.scores=['flux'];tally.estimator='tracklength';model.tallies.append(tally)
    model.export_to_xml(directory)
    for name in ['transport.i','source.json']:(directory/name).write_bytes((parent/name).read_bytes())
    meta=dict(depth=depth,energyRefinement=refinement,energyEdgesEV=energies.tolist(),depthEdgesCM=mesh.z_grid.tolist(),
        volumesCM3=(np.pi*radius**2*np.diff(mesh.z_grid)).tolist(),neutronRateS=source['result']['neutronRateS'],
        codeSHA256=sha(__file__),inputSHA256={n:sha(directory/n) for n in ['geometry.xml','materials.xml','settings.xml','tallies.xml','transport.i','source.json']})
    (directory/'spectrum-input.json').write_text(json.dumps(meta,indent=2)+'\n')
    return meta


def summarize(directory):
    directory=Path(directory);meta=json.loads((directory/'spectrum-input.json').read_text())
    if sha(__file__)!=meta['codeSHA256'] or any(sha(directory/n)!=v for n,v in meta['inputSHA256'].items()):
        raise ValueError('Stale activation spectrum inputs.')
    with openmc.StatePoint(directory/'statepoint.30.h5') as sp:
        tally=sp.get_tally(name='activation_spectrum')
        factor=meta['neutronRateS']/np.array(meta['volumesCM3'])[:,None]
        mean=tally.mean.reshape(2*meta['depth'],-1)*factor
        error=tally.std_dev.reshape(mean.shape)*factor
        result=dict(**meta,flux=mean.tolist(),fluxSE=error.tolist(),emptyBins=(mean==0).tolist(),qualified=False)
    (directory/'spectrum-results.json').write_text(json.dumps(result)+'\n')
    print(json.dumps(dict(regions=len(mean),groups=mean.shape[1],emptyBins=int(np.count_nonzero(mean==0)),
                         totalFlux=mean.sum(axis=1).tolist()),indent=2))
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('parent');p.add_argument('directory')
    p.add_argument('--depth',type=int,default=8);p.add_argument('--energy-refinement',type=int,default=1)
    p.add_argument('--particles',type=int,default=100000);p.add_argument('--seed',type=int,default=101)
    a=p.parse_args();prepare(a.parent,a.directory,a.depth,a.energy_refinement,a.particles,a.seed)
    run(a.directory);summarize(a.directory)

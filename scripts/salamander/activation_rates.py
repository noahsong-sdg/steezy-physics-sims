"""Fold evaluated neutron cross sections with depth-resolved group flux.

Flux values are group integrals in n/(cm² s). Cross sections use barns.
The within-group approximation is constant flux density in energy. Its error
requires an energy-refinement check; a zero sampled bin is not a data bound.
"""
import argparse
import json
from pathlib import Path
from types import SimpleNamespace
import h5py
import numpy as np
import openmc.data
import openmc.deplete
from radiation_accounting import sha


def read_cross_sections(path):
    """Read reaction cross sections without loading unused angle distributions."""
    with h5py.File(path) as file:
        group=file[next(iter(file))]
        temperature=min(group['kTs'],key=lambda key:abs(float(group['kTs'][key][()])/openmc.data.K_BOLTZMANN-293.6))
        energy=group['energy'][temperature][()]
        reactions={}
        for record in group['reactions'].values():
            if temperature not in record:continue
            data=record[temperature]['xs'];offset=int(data.attrs['threshold_idx'])
            reactions[int(record.attrs['mt'])]=SimpleNamespace(
                redundant=bool(record.attrs['redundant']),
                xs={temperature:openmc.data.Tabulated1D(energy[offset:offset+len(data)],data[()])})
    return SimpleNamespace(reactions=reactions,energy={temperature:energy})


def group_average(function, edges):
    """Integrate the evaluated interpolation, splitting at every data knot."""
    edges=np.asarray(edges,dtype=float)
    if np.any(np.diff(edges)<=0):
        raise ValueError('Energy boundaries must increase.')
    if not isinstance(function,openmc.data.Tabulated1D):
        raise TypeError('A tabulated evaluated cross section is required.')
    if any(int(i)!=2 for i in function.interpolation):
        raise ValueError('Group integration requires reconstructed linear cross sections.')
    knots=np.unique(np.r_[edges,function.x[(function.x>edges[0])&(function.x<edges[-1])]])
    # Reconstructed reactions are zero below threshold, not a constant extension.
    values=np.asarray(function(knots))
    segment=np.diff(knots)*(values[:-1]+values[1:])/2
    segment[knots[1:]<=function.x[0]]=0
    segment[knots[:-1]>=function.x[-1]]=0
    integrals=np.r_[0,np.cumsum(segment)]
    return np.diff(integrals[np.searchsorted(knots,edges)])/np.diff(edges)


def channel_xs(neutron, channel, edges, mappings=None):
    """Select nonredundant physical MTs, including raw ENDF breakup flags."""
    mts={18} if channel=='fission' else set(openmc.deplete.chain.REACTIONS[channel].mts)
    if mappings is not None:
        mts={r['mt'] for r in mappings.get(channel,[])}
    selected=[mt for mt in mts if mt in neutron.reactions and not neutron.reactions[mt].redundant]
    total=np.zeros(len(edges)-1)
    for mt in selected:
        xs=next(iter(neutron.reactions[mt].xs.values()))
        total+=group_average(xs,edges)
    return total,selected


def fold(chain, library, spectrum, mappings=None):
    """Return complete rate dictionaries for available neutron evaluations.

    Missing nuclide evaluations remain an explicit list. A caller must check
    reachable inventory coverage before using the rates in a physical result.
    """
    paths={n:entry['path'] for entry in library.libraries if entry['type']=='neutron' for n in entry['materials']}
    flux=np.asarray(spectrum['flux']);errors=np.asarray(spectrum['fluxSE'])
    rates=[{} for _ in flux];uncertainty=[{} for _ in flux]
    missing=[];selection={};short_range=[]
    for nuclide in chain.nuclides:
        if not nuclide.reactions:
            continue
        if nuclide.name not in paths:
            missing.append(nuclide.name);continue
        neutron=read_cross_sections(paths[nuclide.name])
        maximum=max(grid[-1] for grid in neutron.energy.values())
        if np.any(flux[:,np.asarray(spectrum['energyEdgesEV'])[1:]>maximum]>0):
            short_range.append(dict(nuclide=nuclide.name,maximumEV=float(maximum)))
            continue
        selection[nuclide.name]={}
        for reaction in sorted({r.type for r in nuclide.reactions}):
            xs,mts=channel_xs(neutron,reaction,spectrum['energyEdgesEV'],
                              None if mappings is None else mappings.get(nuclide.name))
            selection[nuclide.name][reaction]=mts
            # Sum standard errors conservatively; bins share histories.
            means=flux@xs*1e-24;ses=errors@xs*1e-24
            for i in range(len(flux)):
                rates[i].setdefault(nuclide.name,{})[reaction]=float(means[i])
                uncertainty[i].setdefault(nuclide.name,{})[reaction]=float(ses[i])
    return dict(rates=rates,conservativeSE=uncertainty,missingEvaluations=missing,
                insufficientEnergyRange=short_range,selectedMTs=selection,qualified=False)


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('chain',type=Path);p.add_argument('library',type=Path)
    p.add_argument('spectrum',type=Path);p.add_argument('output',type=Path);p.add_argument('--mappings',type=Path)
    a=p.parse_args()
    if a.output.exists():raise FileExistsError(a.output)
    spectrum=json.loads(a.spectrum.read_text())
    if any(sha(a.spectrum.parent/n)!=v for n,v in spectrum['inputSHA256'].items()):
        raise ValueError('Stale spectrum inputs.')
    result=fold(openmc.deplete.Chain.from_xml(a.chain),openmc.data.DataLibrary.from_xml(a.library),spectrum,
                json.loads(a.mappings.read_text())['rawReactionMappings'] if a.mappings else None)
    dependencies=[a.chain,a.library,a.spectrum,Path(__file__)]
    if a.mappings:dependencies.append(a.mappings)
    result['inputSHA256']={str(path):sha(path) for path in dependencies}
    a.output.write_text(json.dumps(result)+'\n')

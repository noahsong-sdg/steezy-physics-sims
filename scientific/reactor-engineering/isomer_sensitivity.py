"""Quantify same-isotope production and conditional missing-neutron interactions."""
from copy import deepcopy
import inspect
import json
from pathlib import Path
import sys
import numpy as np
import openmc
import openmc.deplete
from current_inventory_transport import ROOT, DATA, sha, verify
from current_inventory_history import initial_atoms, replace_initial_rates, fusion_births, all_residual_states
from current_inventory_carbon import fold_with_carbon
from activation_rates import fold, read_cross_sections
from activation_bound import bound
from decay_envelope import envelope


def group_maximum(function,edges):
    edges=np.asarray(edges,dtype=float)
    if not np.isfinite(edges).all() or (np.diff(edges)<=0).any() or any(i!=2 for i in function.interpolation):
        raise ValueError('Require increasing finite edges and linear evaluated interpolation.')
    points=np.unique(np.r_[edges,function.x[(function.x>edges[0])&(function.x<edges[-1])]])
    values=function(points);segments=np.maximum(values[:-1],values[1:])
    segments[(points[1:]<=function.x[0])|(points[:-1]>=function.x[-1])]=0.
    groups=np.searchsorted(edges,points[:-1],side='right')-1
    result=np.zeros(len(edges)-1);np.maximum.at(result,groups,segments)
    return result


def inelastic_controls(chain,paths,spectrum):
    states={}
    for node in chain.nuclides:
        if '_' in node.name:states.setdefault(node.name.split('_')[0],[]).append(node.name)
    records={};flux=np.asarray(spectrum['flux'])+5*np.asarray(spectrum['fluxSE'])
    for parent,daughters in sorted(states.items()):
        if parent not in paths:continue
        neutron=read_cross_sections(paths[parent])
        mts=[4] if 4 in neutron.reactions else [mt for mt,r in neutron.reactions.items() if 51<=mt<=91 and not r.redundant]
        if not mts:continue
        maximum=sum((group_maximum(next(iter(neutron.reactions[mt].xs.values())),spectrum['energyEdgesEV']) for mt in mts),np.zeros(flux.shape[1]))
        records[parent]=dict(states=daughters,mts=mts,ratesS=(flux@maximum*1e-24).tolist())
    return records


def add_production(lumped,controls,index):
    result=deepcopy(lumped)
    for parent,row in controls.items():
        rate=row['ratesS'][index]
        entry=result.setdefault(parent,dict(lossPerAtomS=0.,productionPerAtomS={}))
        for daughter in row['states']:
            entry['productionPerAtomS'][daughter]=entry['productionPerAtomS'].get(daughter,0.)+rate
    return result


def coverage_chain(chain,paths):
    checked=deepcopy(chain)
    for node in checked.nuclides:
        if node.name not in paths and not node.reactions:
            # This marker requests coverage only. It never enters a rate solve.
            node.add_reaction('(n,gamma)',node.name,0.,1.)
    return checked


def missing_reaction_bound(chain,rate_record,power,flux_upper,exposure=10.):
    missing={n for n in power['stoppedStates'] if n in chain.nuclide_dict and chain[n].reactions}
    if missing:raise ValueError('The decay-only sensitivity still has unsupported neutron states.')
    atom_time=0.;details={}
    for name in rate_record:
        node=chain[name]
        if not node.half_life:
            continue
        activity=power['nuclides'].get(name,{}).get('activityUpperBq',0.)
        # Missing states start empty. Their feed is bounded by the same
        # positive activity envelope. Limit both lifetime and buildup time.
        occupancy=activity*min(node.half_life/np.log(2),exposure)*exposure
        atom_time+=occupancy
        details[name]=dict(halfLifeS=node.half_life,atomTimeUpperAtomS=occupancy)
    coefficient=atom_time*flux_upper*1e-24
    return dict(states=details,firstMissingInteractionUpperPerBarn=coefficient,
        caps=[dict(totalCrossSectionCapBarn=cap,probabilityUpper=min(1.,cap*coefficient)) for cap in (1.,1000.,1e6)])


def unresolved_decay_bound(chain,checked,atoms,conditional,unknown,lumped):
    rates=deepcopy(conditional)
    for name in unknown:
        if chain[name].half_life and not chain[name].reactions:
            rates[name]={'(n,gamma)':0.}
    arrival=bound(checked,atoms,rates,lumped=lumped)
    unresolved=sum(v for n,v in arrival['firstArrivalUpperAtoms'].items()
        if n not in chain.nuclide_dict or not chain[n].half_life)
    return unresolved+arrival['seriesRemainderAtoms']+arrival['arithmeticAllowanceAtoms']


def run(backing,seed,level,output):
    output=Path(output).resolve();output.mkdir(exist_ok=False)
    record_path=ROOT/f'output/current-inventory-transport-20261130/{backing}-s{seed}/activation.json'
    record=json.loads(record_path.read_text());verify(record['inputSHA256'])
    data=ROOT/'output/current-inventory-library-v4-20261130' if backing=='stainless316' else DATA
    chain_path=data/f"chain-{'steel' if backing=='stainless316' else 'copper'}-2025.xml"
    library_path=data/'activation-library-v3.xml';mapping_path=chain_path.with_suffix('.json')
    manifest=json.loads(library_path.with_suffix('.json').read_text())
    if sha(library_path)!=manifest['librarySHA256']:raise ValueError('Stale activation library.')
    verify({r['path']:r['sha256'] for r in manifest['files'].values()})
    chain=openmc.deplete.Chain.from_xml(chain_path);upper,_=all_residual_states(chain)
    library=openmc.data.DataLibrary.from_xml(library_path);paths={n:e['path'] for e in library.libraries for n in e['materials']}
    spectrum=record['spectra'][level-1];rates=fold(chain,library,spectrum,json.loads(mapping_path.read_text())['rawReactionMappings'])
    replace_initial_rates(record,rates['rates'],rates['conservativeSE'])
    names={n for i in range(64) for n in initial_atoms(record,i)};lumped=fold_with_carbon(names,paths,spectrum)
    controls=inelastic_controls(chain,paths,spectrum);checked=coverage_chain(upper,paths)
    source_path=ROOT/f'output/graduate-study-losses-20261130/transport-v2/{backing}-r4-z16-s101/baseline/source.json'
    source=json.loads(source_path.read_text());regions=[]
    dependencies=[Path(__file__).resolve(),record_path,chain_path,mapping_path,library_path,library_path.with_suffix('.json'),source_path,
        ROOT/'docs/requirements/studies/S-02-ISOMER-ELECTRON-CONTROLS.md']
    dependencies += [Path(inspect.getfile(f)).resolve() for f in (fold, bound, envelope, initial_atoms, fold_with_carbon)]
    dependencies += [Path(m.__file__).resolve() for m in tuple(sys.modules.values())
        if getattr(m,'__file__',None) and str(ROOT) in str(m.__file__) and str(m.__file__).endswith('.py')]
    identities={str(p):sha(p) for p in dependencies}
    for i,means in enumerate(rates['rates']):
        atoms=initial_atoms(record,i);atoms['He4']=atoms.get('He4',0)+10*fusion_births(record,i,source)
        high={n:{c:v+5*rates['conservativeSE'][i][n][c] for c,v in row.items()} for n,row in means.items()}
        extra={n:dict(lossPerAtomS=r['lossPerAtomS'],productionPerAtomS={d:v+5*r['productionConservativeSE'][d] for d,v in r['productionPerAtomS'].items()}) for n,r in lumped[i].items()}
        extra=add_production(extra,controls,i)
        arrival=bound(checked,atoms,high,lumped=extra)
        unknown=[n.name for n in upper.nuclides if n.name not in paths or set(r.type for r in n.reactions)-high.get(n.name,{}).keys()]
        if set(atoms)&set(unknown):raise ValueError('The residence bound requires initially empty unsupported states.')
        conditional=deepcopy(high)
        for name in unknown:conditional[name]={r.type:0. for r in upper[name].reactions}
        power=envelope(upper,atoms,conditional,extra)
        events=missing_reaction_bound(upper,unknown,power,float(np.sum(np.asarray(spectrum['flux'])[i]+5*np.asarray(spectrum['fluxSE'])[i])))
        unresolved=unresolved_decay_bound(upper,checked,atoms,conditional,unknown,extra)
        regions.append(dict(index=i,arrival=arrival,conditionalDecayOnlyEmissionUpperW=power['recoverableEmissionUpperW'],
            unresolvedDecayEntryUpperAtoms=unresolved,missingInteractions=events))
        if i%16==15:print(backing,seed,level,i+1,flush=True)
    verify(identities)
    coefficient=sum(r['missingInteractions']['firstMissingInteractionUpperPerBarn'] for r in regions)
    unresolved=sum(r['unresolvedDecayEntryUpperAtoms'] for r in regions)
    caps=[dict(totalCrossSectionCapBarn=cap,probabilityUpper=min(1.,unresolved+cap*coefficient)) for cap in (1.,1000.,1e6)]
    result=dict(backing=backing,seed=seed,energyRefinement=level,qualified=False,appIntegrationAllowed=False,regions=regions,
        firstStateArrivalProbabilityUpper=min(1.,sum(r['arrival']['conditionalOmissionProbabilityUpper'] for r in regions)),
        conditionalDecayOnlyEmissionUpperW=sum(r['conditionalDecayOnlyEmissionUpperW'] for r in regions),
        firstMissingInteractionUpperPerBarn=coefficient,capForOneBillionthEventBarn=max(0.,1e-9-unresolved)/coefficient if coefficient else None,
        conditionalEventCaps=caps,
        unresolvedDecayEntryUpperAtoms=sum(r['unresolvedDecayEntryUpperAtoms'] for r in regions),
        controls=controls,inputSHA256=identities,
        scope='Overcounted same-isotope production; known decays active. Missing neutron channels use zero only in the named sensitivity. Event bounds require an assumed total cross-section cap. Not complete activation or measured data.')
    (output/'result.json').write_text(json.dumps(result,indent=2)+'\n')
    print('COMPLETE',result['firstStateArrivalProbabilityUpper'],result['conditionalDecayOnlyEmissionUpperW'],coefficient,flush=True)


if __name__=='__main__':run(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4])

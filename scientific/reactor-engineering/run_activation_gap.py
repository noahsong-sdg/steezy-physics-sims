"""Repeat the isomer envelope with matched product data and state transitions."""
import json
from pathlib import Path
import sys
import numpy as np
import openmc.deplete
from current_inventory_transport import ROOT, sha
from current_inventory_history import initial_atoms, replace_initial_rates, fusion_births, all_residual_states
from current_inventory_carbon import fold_with_carbon
from activation_rates import fold, read_cross_sections
from activation_bound import bound
from decay_envelope import envelope
from isomer_sensitivity import group_maximum, add_production, coverage_chain, missing_reaction_bound, unresolved_decay_bound
from audit_isomer_electron import verify_inputs


def state_controls(chain,paths,spectrum):
    groups={}
    for node in chain.nuclides:groups.setdefault(node.name.split('_')[0],[]).append(node.name)
    flux=np.asarray(spectrum['flux'])+5*np.asarray(spectrum['fluxSE']);records={}
    for parent,path in sorted(paths.items()):
        daughters=[n for n in groups.get(parent.split('_')[0],[]) if n!=parent]
        if not daughters or parent not in chain.nuclide_dict:continue
        data=read_cross_sections(path)
        mts=[4] if 4 in data.reactions else [mt for mt,r in data.reactions.items() if 51<=mt<=91 and not r.redundant]
        if not mts:continue
        xs=sum((group_maximum(next(iter(data.reactions[mt].xs.values())),spectrum['energyEdgesEV']) for mt in mts),np.zeros(flux.shape[1]))
        records[parent]=dict(states=daughters,mts=mts,ratesS=(flux@xs*1e-24).tolist())
    return records


def run(backing,seed,level,library_folder,output,original_root):
    output=Path(output).resolve();output.mkdir(exist_ok=False);library_folder=Path(library_folder).resolve()
    extension=json.loads((library_folder/'extension.json').read_text())
    verify_inputs(extension['inputSHA256'],original_root);verify_inputs(extension['outputSHA256'],original_root)
    record_path=ROOT/f'output/current-inventory-transport-20261130/{backing}-s{seed}/activation.json'
    record=json.loads(record_path.read_text());verify_inputs(record['inputSHA256'],original_root)
    chain_path=library_folder/f"chain-{'steel' if backing=='stainless316' else 'copper'}-2025.xml"
    chain=openmc.deplete.Chain.from_xml(chain_path);upper,_=all_residual_states(chain)
    library_path=library_folder/'activation-library-v3.xml';mapping_path=chain_path.with_suffix('.json')
    library=openmc.data.DataLibrary.from_xml(library_path);paths={n:e['path'] for e in library.libraries for n in e['materials']}
    spectrum=record['spectra'][level-1]
    rates=fold(chain,library,spectrum,json.loads(mapping_path.read_text())['rawReactionMappings'])
    replace_initial_rates(record,rates['rates'],rates['conservativeSE'])
    names={n for i in range(64) for n in initial_atoms(record,i)};lumped=fold_with_carbon(names,paths,spectrum)
    controls=state_controls(chain,paths,spectrum);checked=coverage_chain(upper,paths)
    source_path=ROOT/f'output/graduate-study-losses-20261130/transport-v2/{backing}-r4-z16-s101/baseline/source.json'
    source=json.loads(source_path.read_text());regions=[]
    dependencies=[record_path,chain_path,mapping_path,library_path,library_folder/'extension.json',source_path,
        ROOT/'docs/requirements/studies/S-02-ACTIVATION-GAP-EXTENSION.md']
    dependencies += [Path(m.__file__).resolve() for m in tuple(sys.modules.values()) if getattr(m,'__file__',None)
        and str(ROOT) in str(m.__file__) and str(m.__file__).endswith('.py')]
    identities={str(p):sha(p) for p in dependencies}
    for i,means in enumerate(rates['rates']):
        atoms=initial_atoms(record,i);atoms['He4']=atoms.get('He4',0)+10*fusion_births(record,i,source)
        high={n:{c:v+5*rates['conservativeSE'][i][n][c] for c,v in row.items()} for n,row in means.items()}
        extra={n:dict(lossPerAtomS=r['lossPerAtomS'],productionPerAtomS={d:v+5*r['productionConservativeSE'][d]
            for d,v in r['productionPerAtomS'].items()}) for n,r in lumped[i].items()}
        extra=add_production(extra,controls,i)
        arrival=bound(checked,atoms,high,lumped=extra)
        unknown=[n.name for n in upper.nuclides if n.name not in paths or {r.type for r in n.reactions}-high.get(n.name,{}).keys()]
        if set(atoms)&set(unknown):raise ValueError('Unsupported states must start empty.')
        conditional=dict(high)
        for name in unknown:conditional[name]={r.type:0. for r in upper[name].reactions}
        power=envelope(upper,atoms,conditional,extra)
        events=missing_reaction_bound(upper,unknown,power,float(np.sum(np.asarray(spectrum['flux'])[i]+5*np.asarray(spectrum['fluxSE'])[i])))
        events['states']={n:r for n,r in events['states'].items() if r['atomTimeUpperAtomS']>0}
        unresolved=unresolved_decay_bound(upper,checked,atoms,conditional,unknown,extra)
        regions.append(dict(index=i,firstStateArrivalProbabilityUpper=arrival['conditionalOmissionProbabilityUpper'],
            conditionalDecayOnlyEmissionUpperW=power['recoverableEmissionUpperW'],missingInteractions=events,unresolvedDecayEntryUpperAtoms=unresolved))
        if i%16==15:print(backing,seed,level,i+1,flush=True)
    coefficient=sum(r['missingInteractions']['firstMissingInteractionUpperPerBarn'] for r in regions)
    unresolved=sum(r['unresolvedDecayEntryUpperAtoms'] for r in regions)
    verify_inputs(identities,original_root)
    result=dict(backing=backing,seed=seed,energyRefinement=level,qualified=False,appIntegrationAllowed=False,regions=regions,
        firstStateArrivalProbabilityUpper=min(1.,sum(r['firstStateArrivalProbabilityUpper'] for r in regions)),
        conditionalDecayOnlyEmissionUpperW=sum(r['conditionalDecayOnlyEmissionUpperW'] for r in regions),
        firstMissingInteractionUpperPerBarn=coefficient,unresolvedDecayEntryUpperAtoms=unresolved,
        capForOneBillionthEventBarn=max(0.,1e-9-unresolved)/coefficient if coefficient else None,
        conditionalEventCaps=[dict(totalCrossSectionCapBarn=c,probabilityUpper=min(1.,unresolved+c*coefficient)) for c in (1.,1e3,1e6)],
        suppressedNeutronChannels={n:sorted({r.type for r in upper[n].reactions}) for n in unknown},controls=controls,inputSHA256=identities)
    (output/'result.json').write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':run(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),*sys.argv[4:])

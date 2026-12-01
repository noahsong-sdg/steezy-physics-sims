"""Full fixed-rate transmutation, radioactive decay and D-T fuel consumption.

Rates are reactions/(parent atom s). Inventories are atoms. Use OpenMC's
transmutation matrix and CRAM48 solver; do not replace parent loss by a fixed
production source. Missing active reaction data is an error.
"""
import numpy as np
import openmc.deplete
from openmc.deplete.cram import CRAM48
from scipy.sparse import csc_matrix
from radiation_accounting import EV_J
from activation_coverage import decay_products


def matrices(chain, per_atom_rates, fusion_per_tritium_s=0, lumped_rates=None):
    if not np.isfinite(fusion_per_tritium_s) or fusion_per_tritium_s < 0:
        raise ValueError('Fusion rate must be finite and nonnegative.')
    rates = openmc.deplete.ReactionRates(['region'],[n.name for n in chain.nuclides],chain.reactions)
    for parent,reactions in per_atom_rates.items():
        for reaction,value in reactions.items():
            if not np.isfinite(value) or value < 0:
                raise ValueError('Reaction rates must be finite and nonnegative.')
            rates.set('region',parent,reaction,value)
    on = csc_matrix(chain.form_matrix(rates[0]))
    if lumped_rates:
        rows,cols,values=[],[],[]
        for parent,record in lumped_rates.items():
            i=chain.nuclide_dict[parent]
            loss=record['lossPerAtomS']
            if not np.isfinite(loss) or loss<0:
                raise ValueError('Lumped loss rates must be finite and nonnegative.')
            rows.append(i);cols.append(i);values.append(-loss)
            for product,rate in record['productionPerAtomS'].items():
                if not np.isfinite(rate) or rate<0:
                    raise ValueError('Lumped production rates must be finite and nonnegative.')
                if rate==0:continue
                rows.append(chain.nuclide_dict[product]);cols.append(i);values.append(rate)
        on+=csc_matrix((values,(rows,cols)),shape=on.shape)
    if fusion_per_tritium_s:
        i=chain.nuclide_dict['H3'];j=chain.nuclide_dict['He4']
        addition=csc_matrix(([-fusion_per_tritium_s,fusion_per_tritium_s],([i,j],[i,i])),shape=on.shape)
        on += addition
    return on,csc_matrix(chain.decay_matrix)


def evolve(chain,initial,per_atom_rates,times,exposure_s=10,fusion_per_tritium_s=0,lumped_rates=None):
    if any(not np.isfinite(v) or v < 0 for v in [*initial.values(),*times,exposure_s]):
        raise ValueError('Inventories and times must be finite and nonnegative.')
    initial_names=set(initial)
    # Require explicit rate data even when the evaluated value is zero.
    reachable=set(initial_names)
    if fusion_per_tritium_s:
        reachable.add('He4')
    pending=list(reachable)
    while pending:
        parent=pending.pop()
        if parent not in chain.nuclide_dict:
            raise ValueError(f'Missing decay data for reachable product: {parent}')
        nuclide=chain[parent]
        if nuclide.reactions and parent not in per_atom_rates:
            raise ValueError(f'Missing reaction rates for reachable parent: {parent}')
        expected={r.type for r in nuclide.reactions}
        if expected-set(per_atom_rates.get(parent,{})):
            raise ValueError(f'Incomplete reaction rates for {parent}')
        daughters=decay_products(chain,nuclide)
        if lumped_rates and parent in lumped_rates:
            daughters.update(n for n,r in lumped_rates[parent]['productionPerAtomS'].items() if r>0)
        for r in nuclide.reactions:
            if per_atom_rates[parent][r.type] > 0:
                daughters.add(r.target)
                daughters.update(openmc.deplete.chain.REACTIONS[r.type].secondaries)
        for daughter in daughters:
            if daughter is None:
                raise ValueError(f'Unresolved daughter for {parent}')
            if daughter not in reachable:
                reachable.add(daughter);pending.append(daughter)
    active_lumped={n:r for n,r in (lumped_rates or {}).items() if n in reachable}
    on,off=matrices(chain,per_atom_rates,fusion_per_tritium_s,active_lumped)
    state=np.zeros(len(chain.nuclides))
    for name,count in initial.items():state[chain.nuclide_dict[name]]=count
    output=[];previous=0.
    for time in times:
        if time < previous:
            raise ValueError('Inventory times must increase.')
        if previous < exposure_s < time:
            state=CRAM48(on,state,exposure_s-previous);previous=exposure_s
        if time > previous:
            state=CRAM48(on if previous < exposure_s else off,state,time-previous)
        activities={n.name:float(state[i]*np.log(2)/n.half_life) for i,n in enumerate(chain.nuclides)
                    if n.name in reachable and n.half_life}
        output.append(dict(timeS=time,atoms={name:float(state[chain.nuclide_dict[name]]) for name in sorted(reachable)},
            activityBq=activities,emittedRecoverableW=sum(activities.get(n.name,0)*n.decay_energy*EV_J for n in chain.nuclides)))
        previous=time
    return output

"""List the missing data on reachable neutron/decay paths without hiding gaps."""
import openmc.deplete


def decay_products(chain,nuclide):
    """Match the residual and light products in OpenMC's decay matrix."""
    products=set()
    for mode in nuclide.decay_modes:
        if mode.branching_ratio<=0:continue
        products.add(mode.target)
        if 'alpha' in mode.type and 'He4' in chain.nuclide_dict:products.add('He4')
        elif 'p' in mode.type and 'H1' in chain.nuclide_dict:products.add('H1')
    return products


def frontier(chain,initial,rates,lumped=None):
    pending=list(initial);seen=set(pending);missing=set();unresolved=[]
    while pending:
        name=pending.pop()
        if name not in chain.nuclide_dict:
            unresolved.append(name);continue
        nuclide=chain[name]
        daughters=decay_products(chain,nuclide)
        expected={r.type for r in nuclide.reactions}
        if expected-set(rates.get(name,{})):
            missing.add(name)
        else:
            for reaction in nuclide.reactions:
                if rates[name][reaction.type]>0:
                    daughters.add(reaction.target)
                    if reaction.type!='fission':
                        daughters.update(openmc.deplete.chain.REACTIONS[reaction.type].secondaries)
        if lumped and name in lumped:
            daughters.update(n for n,r in lumped[name]['productionPerAtomS'].items() if r>0)
        for daughter in daughters:
            if daughter is None:
                unresolved.append(name)
            elif daughter not in seen:
                seen.add(daughter);pending.append(daughter)
    return dict(reachable=sorted(seen),missingEvaluations=sorted(missing),unresolvedDaughters=sorted(set(unresolved)))

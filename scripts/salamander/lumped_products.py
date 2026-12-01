"""Resolve ENDF MT5 production yields instead of assigning a single daughter."""
import io
import zipfile
import numpy as np
import openmc.data
from activation_rates import group_average,read_cross_sections
from reaction_energy import ARCHIVE,evaluations


def production_average(xs, yield_function, edges):
    """Integrate cross section times product yield on their combined grid."""
    if any(int(i)!=2 for f in [xs,yield_function] for i in f.interpolation):
        raise ValueError('Product integration requires linear evaluated interpolation.')
    points=np.unique(np.r_[xs.x,yield_function.x,edges])
    values=xs(points)*yield_function(points)
    values[(points<xs.x[0])|(points>xs.x[-1])]=0
    values[(points<yield_function.x[0])|(points>yield_function.x[-1])]=0
    # Both factors are linear. Their product is quadratic, so Simpson's rule
    # is exact on each shared interpolation interval.
    mid=(points[:-1]+points[1:])/2
    center=xs(mid)*yield_function(mid)
    segment=np.diff(points)*(values[:-1]+4*center+values[1:])/6
    segment[(mid<xs.x[0])|(mid>xs.x[-1])|(mid<yield_function.x[0])|(mid>yield_function.x[-1])]=0
    integral=np.r_[0,np.cumsum(segment)]
    return np.diff(integral[np.searchsorted(points,edges)])/np.diff(edges)



def inelastic_isomers(parent,evaluation,edges):
    """Fold explicitly identified MF10 isomer production, not prompt levels.

    Nb93's original VII.1 MF8 identifies the 30.82 keV, 508118000 s
    state as LFS=1. ENDF80 decay identifies Nb93_m1 at 30.77 keV.
    Keep the evaluated identity explicit: LFS is not generally an m ordinal.
    """
    if (8,4) not in evaluation.section:
        if any((mf,4) in evaluation.section for mf in [9,10]):
            raise ValueError(f'Missing inelastic product identities: {parent}')
        return {}
    section=io.StringIO(evaluation.section[8,4])
    header=openmc.data.endf.get_head_record(section)
    states={}
    for _ in range(header[4]):
        if header[5]!=0:raise ValueError('Unsupported MF8 inelastic identity format.')
        params,decay=openmc.data.endf.get_list_record(section)
        za,energy,lmf,lfs=params[:4]
        # Exact signature of the retained original evaluation. A new library
        # or state requires an explicit identity review rather than proximity.
        if (parent,za,energy,lmf,lfs)!=(
                'Nb93',41093.,30820.,10,1) or len(decay)==0 or decay[0]!=508118000.:
            raise ValueError(f'Unresolved inelastic product identity: {parent} LFS={lfs}')
        if lfs in states:raise ValueError('Duplicate inelastic product identity.')
        states[lfs]='Nb93_m1'
    if (10,4) not in evaluation.section:raise ValueError('Missing MF10 inelastic production.')
    section=io.StringIO(evaluation.section[10,4])
    header=openmc.data.endf.get_head_record(section);products={};seen=set()
    for _ in range(header[4]):
        params,xs=openmc.data.endf.get_tab1_record(section)
        lfs=params[3]
        if lfs not in states or lfs in seen or params[2]!=41093:
            raise ValueError('Inconsistent MF10 inelastic product identity.')
        seen.add(lfs)
        products[states[lfs]]=group_average(xs,edges)
    if seen!=set(states):raise ValueError('Incomplete MF10 inelastic production.')
    return products


def add_inelastic(records,parent,products,flux,errors):
    """Convert ground atoms to isomers; ground-returning scattering is retained."""
    for product,average in products.items():
        rates=flux@average*1e-24;uncertainty=errors@average*1e-24
        for i,row in enumerate(records):
            entry=row.setdefault(parent,dict(lossPerAtomS=0.,lossConservativeSE=0.,
                productionPerAtomS={},productionConservativeSE={}))
            entry['lossPerAtomS']+=float(rates[i])
            entry['lossConservativeSE']+=float(uncertainty[i])
            entry['productionPerAtomS'][product]=entry['productionPerAtomS'].get(product,0.)+float(rates[i])
            entry['productionConservativeSE'][product]=entry['productionConservativeSE'].get(product,0.)+float(uncertainty[i])


def fold(parents,paths,spectrum):
    flux=np.asarray(spectrum['flux']);errors=np.asarray(spectrum['fluxSE'])
    edges=np.asarray(spectrum['energyEdgesEV']);records=[{} for _ in flux]
    index=evaluations(ARCHIVE)
    with zipfile.ZipFile(ARCHIVE) as archive:
        for parent in sorted(parents):
            if parent not in index:raise ValueError(f'Missing original evaluation: {parent}')
            evaluation=openmc.data.endf.Evaluation(io.StringIO(archive.read(index[parent]).decode()))
            neutron=read_cross_sections(paths[parent])
            add_inelastic(records,parent,inelastic_isomers(parent,evaluation,edges),flux,errors)
            if 5 not in neutron.reactions:continue
            xs=next(iter(neutron.reactions[5].xs.values()))
            loss=flux@group_average(xs,edges)*1e-24
            loss_error=errors@group_average(xs,edges)*1e-24
            if (6,5) not in evaluation.section:
                if np.any(loss>0):raise ValueError(f'Missing MT5 product yields: {parent}')
                continue
            reaction=openmc.data.Reaction.from_endf(evaluation,5)
            production={};production_error={}
            for product in reaction.products:
                if product.particle in ['neutron','photon']:continue
                if not isinstance(product.yield_,openmc.data.Tabulated1D):
                    raise TypeError(f'Unsupported MT5 yield: {parent} {product.particle}')
                average=production_average(xs,product.yield_,edges)
                production[product.particle]=flux@average*1e-24
                production_error[product.particle]=errors@average*1e-24
            for i in range(len(flux)):
                entry=records[i].setdefault(parent,dict(lossPerAtomS=0.,lossConservativeSE=0.,
                    productionPerAtomS={},productionConservativeSE={}))
                entry['lossPerAtomS']+=float(loss[i]);entry['lossConservativeSE']+=float(loss_error[i])
                for n,r in production.items():
                    entry['productionPerAtomS'][n]=entry['productionPerAtomS'].get(n,0.)+float(r[i])
                    entry['productionConservativeSE'][n]=entry['productionConservativeSE'].get(n,0.)+float(production_error[n][i])
    return records

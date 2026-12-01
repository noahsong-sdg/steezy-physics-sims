"""Time-uniform decay-power bounds for the frozen, linear target model.

Retain neutron parents and allow each evaluated decay to finish immediately.
This bounds inventories. Bound activity from production, not lambda times that
inventory: very short-lived states must not create an artificial power spike.
Unsupported states stop the bound and remain covered only by the separate
conditional omitted-event gate. Missing reaction branches remain unresolved.
"""
from collections import deque
import math
import numpy as np
import openmc.deplete
from scipy.sparse import csc_matrix
from activation_coverage import frontier
from radiation_accounting import EV_J


def envelope(chain,initial,rates,lumped=None,exposure=10,tolerance=1e-12):
    if any(not np.isfinite(v) or v<0 for v in [exposure,*initial.values()]):
        raise ValueError('Inventories and exposure must be finite and nonnegative.')
    if not np.isfinite(tolerance) or not 0<tolerance<1:raise ValueError('Invalid series tolerance.')
    coverage=frontier(chain,initial,rates,lumped)
    stopped=set(coverage['missingEvaluations'])|set(coverage['unresolvedDaughters'])
    index=dict(chain.nuclide_dict)
    if set(initial)-index.keys():raise ValueError('Initial nuclides require evaluated decay data.')
    for name in sorted(stopped-index.keys()):index[name]=len(index)
    size=len(index);edges=[[] for _ in index];indegree=np.zeros(size,dtype=int)
    constants=np.zeros(size);initial_atoms=np.zeros(size)
    for name,count in initial.items():initial_atoms[index[name]]=count
    for node in chain.nuclides:
        if node.name not in coverage['reachable'] or node.name in stopped or not node.half_life:continue
        parent=index[node.name];constants[parent]=np.log(2)/node.half_life
    decay=chain.decay_matrix.tocoo()
    for daughter,parent,value in zip(decay.row,decay.col,decay.data):
        if daughter==parent or not constants[parent]:continue
        if not np.isfinite(value) or value<0:raise ValueError('Invalid decay production.')
        edges[parent].append((int(daughter),value/constants[parent]));indegree[daughter]+=1
    queue=deque(np.flatnonzero(indegree==0));order=[]
    while queue:
        parent=queue.popleft();order.append(parent)
        for daughter,_ in edges[parent]:
            indegree[daughter]-=1
            if indegree[daughter]==0:queue.append(daughter)
    if len(order)!=size:raise ValueError('The evaluated decay graph has a cycle.')

    def closure(values):
        result=values.copy()
        for parent in order:
            for daughter,branch in edges[parent]:result[daughter]+=branch*result[parent]
        return result

    rows=[];cols=[];values=[]
    def add(parent,daughter,value):
        if not np.isfinite(value) or value<0:raise ValueError('Invalid neutron production rate.')
        if value:rows.append(index[daughter]);cols.append(index[parent]);values.append(value)
    for node in chain.nuclides:
        if node.name not in coverage['reachable'] or node.name in stopped:continue
        for reaction in node.reactions:
            value=rates.get(node.name,{}).get(reaction.type,0)*reaction.branching_ratio
            if not value:continue
            if reaction.target is None:raise ValueError('An unresolved reaction requires an absorbing parent.')
            add(node.name,reaction.target,value)
            for product in openmc.deplete.chain.REACTIONS[reaction.type].secondaries:add(node.name,product,value)
    for parent,record in (lumped or {}).items():
        if parent in stopped or parent not in coverage['reachable']:continue
        for product,value in record['productionPerAtomS'].items():add(parent,product,value)
    neutron=csc_matrix((values,(rows,cols)),shape=(size,size))
    sums=np.ones(size)
    for parent in reversed(order):sums[parent]+=sum(branch*sums[daughter] for daughter,branch in edges[parent])
    q=exposure*float(max(sums))*float(np.max(np.asarray(neutron.sum(axis=0))))
    term=closure(initial_atoms);total=term.copy();norm=float(sum(term))
    for k in range(129):
        log_tail=math.log(norm)+q+(k+1)*math.log(q)-math.lgamma(k+2) if norm and q else -math.inf
        remainder=math.exp(log_tail) if log_tail<700 else math.inf
        if remainder<=tolerance:break
        if k==128:raise ValueError('The population bound did not reach its series tolerance.')
        term=closure(neutron@term)*exposure/(k+1);total+=term
    operations=(size+sum(map(len,edges))+len(values))*(k+3)*64
    gamma=operations*np.finfo(float).eps
    if gamma>=.01:raise ValueError('Excessive arithmetic allowance.')
    upper=(total+remainder+operations*np.finfo(float).tiny)/(1-gamma)
    # For n' = feed-lambda*n, lambda*n(t) <= lambda*n(0)+sup(feed).
    # Apply this inequality in decay order. Stable states emit no decay power.
    activity=closure(constants*initial_atoms+neutron@upper)/(1-gamma)
    charged=0.;photons=0.;by_nuclide={}
    for node in chain.nuclides:
        decay=constants[index[node.name]]
        if not decay:continue
        photon_ev=sum(s.integral()*s.mean() for p,s in node.sources.items() if p=='photon')/decay
        if photon_ev>node.decay_energy*(1+1e-6):raise ValueError(f'Inconsistent decay energy: {node.name}')
        mean_charged=max(0,node.decay_energy-photon_ev)
        a=float(activity[index[node.name]])
        charged+=a*mean_charged*EV_J;photons+=a*photon_ev*EV_J
        if a:by_nuclide[node.name]=dict(activityUpperBq=a,chargedUpperW=a*mean_charged*EV_J,photonUpperW=a*photon_ev*EV_J)
    if not np.isfinite(charged+photons):raise ValueError('Nonfinite emission bound.')
    return dict(chargedEmissionUpperW=charged,photonEmissionUpperW=photons,
        recoverableEmissionUpperW=charged+photons,nuclides=by_nuclide,
        seriesRemainderAtoms=remainder,floatingPointRelativeAllowance=gamma,terms=k+1,
        stoppedStates=sorted(stopped))


def resistance(source):
    target=source['target'];area=source['beam']['beamAreaM2']
    positive=[area,*[target[n] for n in ['filmThicknessM','backingThicknessM','filmConductivityWMK',
        'backingConductivityWMK','backHeatTransferWM2K']]]
    contact=target['contactResistanceM2KPerW']
    if any(not np.isfinite(v) or v<=0 for v in positive) or not np.isfinite(contact) or contact<0:
        raise ValueError('Thermal geometry and transport coefficients must be positive.')
    if target['initialK']!=target['coolantK']:raise ValueError('The temperature bound requires an initial coolant temperature.')
    return (target['filmThicknessM']/target['filmConductivityWMK']+
        target['backingThicknessM']/target['backingConductivityWMK']+contact+1/target['backHeatTransferWM2K'])/area


def cell_deposition_bound(source,power,film_cells,backing_cells):
    """Bound arbitrary cell-averaged deposition with a constant cellwise source.

    Each cell receives the entire emission bound. This is a componentwise
    upper source in the thermal discretization. Its steady solution bounds
    the transient response from zero rise. It is not a continuum hotspot bound.
    """
    resistance(source)
    if not np.isfinite(power) or power<0:raise ValueError('Power must be finite and nonnegative.')
    if any(not isinstance(n,int) or n<1 for n in [film_cells,backing_cells]):raise ValueError('Use positive integer cell counts.')
    c=source['target'];area=source['beam']['beamAreaM2'];film=c['filmThicknessM'];back=c['backingThicknessM']
    edges=np.r_[np.linspace(0,film,film_cells+1),film+back*np.linspace(0,1,backing_cells+1)[1:]**2]
    centers=(edges[:-1]+edges[1:])/2
    weights=np.where(centers<film,(film-centers)/c['filmConductivityWMK']+back/c['backingConductivityWMK']+
        c['contactResistanceM2KPerW'],(film+back-centers)/c['backingConductivityWMK'])
    weights=(weights+1/c['backHeatTransferWM2K'])/area
    return dict(filmCells=film_cells,backingCells=backing_cells,edgesM=edges.tolist(),
        cellPowerUpperW=[power]*len(centers),temperatureUpperK=float(power*sum(weights)))

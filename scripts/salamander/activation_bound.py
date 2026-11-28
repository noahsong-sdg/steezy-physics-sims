"""Positive upper bound on first entry into unsupported inventory states.

Each decay path receives the full time horizon and retains its parent. Each
neutron production term retains its parent. Both changes increase production.
The resulting positive series has a norm bound on its uncomputed remainder.
This bounds omitted-event probability, conditional on evaluated decay data and
the supplied neutron-rate envelope. It is not a thermal or confidence bound.
"""
from collections import deque
import math
import numpy as np
import openmc.deplete
from scipy.sparse import csc_matrix
from activation_coverage import frontier


def bound(chain,initial,rates,exposure=10,cooldown=5,lumped=None,tolerance=1e-12):
    if any(not np.isfinite(v) or v<0 for v in [exposure,cooldown,*initial.values()]) or not 0<tolerance<1:
        raise ValueError('Counts, times and tolerance must be finite and valid.')
    coverage=frontier(chain,initial,rates,lumped)
    stopped=set(coverage['missingEvaluations'])|set(coverage['unresolvedDaughters'])
    index=dict(chain.nuclide_dict)
    for name in sorted(stopped-index.keys()):index[name]=len(index)
    if any(name not in chain.nuclide_dict for name in initial):raise ValueError('Initial states require chain data.')
    size=len(index);edges=[[] for _ in index];indegree=np.zeros(size,dtype=int)
    decay=chain.decay_matrix.tocoo();horizon=exposure+cooldown
    names=[n.name for n in chain.nuclides]
    for row,col,value in zip(decay.row,decay.col,decay.data):
        if row==col or names[col] in stopped or value==0:continue
        if value<0:raise ValueError('Decay production must be nonnegative.')
        rate=np.log(2)/chain.nuclides[col].half_life
        weight=value/rate*(-np.expm1(-rate*horizon))
        edges[col].append((int(row),weight));indegree[row]+=1
    pending=deque(np.flatnonzero(indegree==0));order=[]
    while pending:
        parent=pending.popleft();order.append(parent)
        for daughter,_ in edges[parent]:
            indegree[daughter]-=1
            if indegree[daughter]==0:pending.append(daughter)
    if len(order)!=size:raise ValueError('The evaluated decay graph has a cycle.')

    def closure(vector):
        result=vector.copy()
        for parent in order:
            for daughter,weight in edges[parent]:result[daughter]+=weight*result[parent]
        return result

    # Column sums of the decay closure are obtained without a dense inverse.
    sums=np.ones(size)
    for parent in reversed(order):
        sums[parent]+=sum(weight*sums[daughter] for daughter,weight in edges[parent])
    rows=[];cols=[];values=[]
    def production(parent,daughter,rate):
        if daughter is None:raise ValueError('Unsupported production needs an absorbing parent.')
        if not np.isfinite(rate) or rate<0:raise ValueError('Production rates must be finite and nonnegative.')
        if rate:rows.append(index[daughter]);cols.append(index[parent]);values.append(rate)
    for nuclide in chain.nuclides:
        if nuclide.name in stopped or nuclide.name not in coverage['reachable']:continue
        for reaction in nuclide.reactions:
            rate=rates.get(nuclide.name,{}).get(reaction.type,0)*reaction.branching_ratio
            if not rate:continue
            production(nuclide.name,reaction.target,rate)
            for daughter in openmc.deplete.chain.REACTIONS[reaction.type].secondaries:
                production(nuclide.name,daughter,rate)
    for parent,record in (lumped or {}).items():
        if parent in stopped or parent not in coverage['reachable']:continue
        for daughter,rate in record['productionPerAtomS'].items():production(parent,daughter,rate)
    neutron=csc_matrix((values,(rows,cols)),shape=(size,size))
    q=exposure*float(max(sums))*float(np.max(np.asarray(neutron.sum(axis=0))))
    state=np.zeros(size)
    for name,count in initial.items():state[index[name]]=count
    term=closure(state);total=term.copy();initial_norm=float(sum(term));remainder=0
    for k in range(65):
        log_remainder=(math.log(initial_norm)+q+(k+1)*math.log(q)-math.lgamma(k+2)) if initial_norm and q else -math.inf
        remainder=math.exp(log_remainder) if log_remainder<700 else math.inf
        if remainder<=tolerance:break
        if k==64:raise ValueError('The positive series did not reach its remainder tolerance.')
        term=closure(neutron@term)*(exposure/(k+1));total+=term
    counts={name:float(total[index[name]]) for name in sorted(stopped)}
    if any(not np.isfinite(v) or v<0 for v in counts.values()):raise ValueError('Invalid positive arrival bound.')
    operations=(size+len(decay.data)+len(values))*(k+2)*32
    gamma=operations*np.finfo(float).eps
    if gamma>=.01:raise ValueError('The floating-point operation allowance is too large.')
    arithmetic=sum(counts.values())*gamma/(1-gamma)+operations*np.finfo(float).tiny
    return dict(firstArrivalUpperAtoms=counts,seriesRemainderAtoms=remainder,arithmeticAllowanceAtoms=arithmetic,
        conditionalOmissionProbabilityUpper=min(1.,sum(counts.values())+remainder+arithmetic),terms=k+1,
        scope='Full-horizon decay closure, neutron production without parent losses, positive Taylor series, and a one-norm remainder. Conditional on supplied rates and decay model.')

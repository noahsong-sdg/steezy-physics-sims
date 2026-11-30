"""Separate nested-cell representation and parent-mean population differences."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np


def decompose(coarse,fine):
    coarse,fine=np.asarray(coarse),np.asarray(fine)
    for state in (coarse,fine):
        if (state.ndim!=2 or state.shape[1]!=7 or len(state)<1 or not np.isfinite(state).all()
                or np.any(state[:,1]<=0) or abs(state[:,1].sum()-1)>1e-12
                or np.any(state[:,2:5]<0) or np.any(state[:,2:5]>1)
                or np.max(abs(state[:,2:5].sum(axis=1)-1))>1e-12):
            raise ValueError('Require finite normalized population states and positive unit-volume widths.')
    if len(fine)!=2*len(coarse):raise ValueError('Require two children per parent.')
    child_width=fine[:,1].reshape(-1,2)
    if not np.allclose(child_width.sum(axis=1),coarse[:,1],rtol=0,atol=1e-12):
        raise ValueError('Require nested physical widths.')
    parent=(child_width[:,:,None]*fine[:,2:5].reshape(-1,2,3)).sum(axis=1)/child_width.sum(axis=1)[:,None]
    projection=fine[:,1]@abs(fine[:,2:5]-np.repeat(parent,2,axis=0))
    mean=child_width.sum(axis=1)@abs(parent-coarse[:,2:5])
    local=fine[:,1]@abs(fine[:,2:5]-np.repeat(coarse[:,2:5],2,axis=0))
    lower=abs(projection-mean);upper=projection+mean
    passed=bool(np.all(local>=lower-1e-14) and np.all(local<=upper+1e-14))
    return dict(coarseCells=len(coarse),fineCells=len(fine),projectionTerm=projection.tolist(),
        parentMeanTerm=mean.tolist(),originalLocalL1=local.tolist(),triangleLower=lower.tolist(),
        triangleUpper=upper.tolist(),trianglePassed=passed)


if __name__=='__main__':
    coarse,middle,fine,output=map(Path,sys.argv[1:])
    paths=[coarse,middle,fine]
    states=[np.loadtxt(p,delimiter=',',skiprows=3) for p in paths]
    checks=[decompose(a,b) for a,b in zip(states[:-1],states[1:])]
    digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    summary=dict(comparisons=checks,inputSHA256={str(p):digest(p) for p in paths},runnerSHA256=digest(Path(__file__)),
        protocolSHA256=digest(Path('docs/reviews/graduate-three-level-native-20261130/LOCAL-ERROR-AUDIT.md')),
        acceptanceCriterionChanged=False,spatialAcceptanceEstablished=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    if not all(c['trianglePassed'] for c in checks):raise ValueError('Triangle decomposition failed.')

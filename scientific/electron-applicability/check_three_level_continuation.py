"""Fixed-depth continuation of the independent synthetic three-level reference."""
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
from check_three_level_reference import WEIGHTS, LINES, collision_edges, solve_case

REQUESTED=(.01,1.,1000.,100000.)


def thin_initial(theta,q):
    edges=collision_edges(theta,q)
    for upper,lower,rate in LINES:
        edges[upper,lower]+=rate
    generator=edges.T-np.diag(edges.sum(axis=1))
    rhs=np.zeros(3)
    generator[-1,:]=1
    rhs[-1]=1
    p=np.linalg.solve(generator,rhs)
    gaps=-np.diff(np.log(p/WEIGHTS))
    if np.any(p<=0) or np.any(gaps<=0) or not np.isfinite(gaps).all():
        raise ValueError('Thin equilibrium is outside the noninverted domain')
    return np.tile(np.log(gaps),8)


def depth_path():
    nodes=set(REQUESTED)
    tau=REQUESTED[0]
    while tau<REQUESTED[-1]:
        nodes.add(tau)
        tau*=2
    return sorted(nodes)


def run_path(theta,q,record,solver=solve_case):
    initial=thin_initial(theta,q)
    for tau in depth_path():
        try:
            result=solver(tau,theta,q,initial_log_gaps=initial)
        except (ValueError,FloatingPointError,OverflowError) as error:
            result=dict(tau=tau,theta=theta,q=q,passed=False,error=str(error))
        record(result)
        if not result['passed']:
            return
        initial=np.asarray(result['logGaps'])


if __name__=='__main__':
    output,raw=map(Path,sys.argv[1:])
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh raw directory')
    bridges=[]
    def record(result):
        name=f"case-{result['tau']}-{result['theta']}-{result['q']}.json"
        (raw/name).write_text(json.dumps(result,indent=2)+'\n')
        row={k:v for k,v in result.items() if k not in ('physicalFractions','populations','lines','logGaps')}
        bridges.append(row)
        print(json.dumps(row),flush=True)
    for theta in (1.,5.):
        for q in (.001,.1):
            run_path(theta,q,record)
    cases=[r for r in bridges if r['tau'] in REQUESTED]
    manifest={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    sources={name:hashlib.sha256(Path(__file__).with_name(name).read_bytes()).hexdigest() for name in
             ('check_three_level_continuation.py','check_three_level_reference.py','check_two_level_transfer.py')}
    summary=dict(caseCount=len(cases),expectedCaseCount=16,passingCases=sum(r['passed'] for r in cases),cases=cases,
                 bridgeCount=len(bridges),bridges=bridges,sourceSHA256=sources,
                 rawManifestSHA256=hashlib.sha256((raw/'manifest.json').read_bytes()).hexdigest(),
                 spatialResolutionEstablished=False,nativeAgreementEstablished=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(cases)==16 and all(r['passed'] for r in bridges) else 1)

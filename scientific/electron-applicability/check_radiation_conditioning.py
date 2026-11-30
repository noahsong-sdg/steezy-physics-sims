"""Audit the exact population-to-net-flux identity for the fixed-bath slab."""
import csv
import hashlib
import json
import math
from pathlib import Path
import sys


def audit(tau,theta,epsilon,coarse,fine):
    q=epsilon/(1-epsilon)/(-math.expm1(-theta))
    slope=-tau*q*(math.exp(-theta)+1/3)
    def collision(p):
        return tau*q*math.exp(-theta)+slope*p
    predicted_delta=slope*(fine['mean_upper']-coarse['mean_upper'])
    flux_change=abs(fine['flux']/coarse['flux']-1)
    predicted_change=abs(predicted_delta/coarse['flux'])
    mismatch=max(abs(collision(d['mean_upper'])-d['flux'])/abs(d['flux']) for d in (coarse,fine))
    return dict(tau=tau,theta=theta,epsilon=epsilon,populationToFluxSlope=slope,
                populationChange=abs(fine['mean_upper']-coarse['mean_upper']),
                fluxRelativeChange=flux_change,predictedFluxRelativeChange=predicted_change,
                fluxChangeIdentityError=abs(flux_change-predicted_change),
                fluxIdentityRelativeError=mismatch,
                populationChangeForFluxBudget=.001*abs(coarse['flux'])/abs(slope))


if __name__=='__main__':
    cases,raw,output=map(Path,sys.argv[1:])
    rows=[]
    identities={}
    for case in csv.DictReader(cases.open()):
        tau,theta,epsilon=(float(case[k]) for k in ('tau','theta','epsilon'))
        diagnostics=[]
        for n in (128,256):
            path=raw/f'surface4-{tau}-{theta}-{epsilon}-{n}-32-128.csv'
            identities[path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
            lines=path.read_text().splitlines()
            diagnostics.append(dict(zip(lines[0].split(','),map(float,lines[1].split(',')))))
        rows.append(audit(tau,theta,epsilon,*diagnostics))
    with output.with_suffix('.csv').open('w',newline='') as stream:
        writer=csv.DictWriter(stream,fieldnames=list(rows[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    summary=dict(caseCount=len(rows),maxFluxIdentityRelativeError=max(r['fluxIdentityRelativeError'] for r in rows),
                 maxFluxChangeIdentityError=max(r['fluxChangeIdentityError'] for r in rows),
                 rawSHA256=identities,scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                 priorCasesSHA256=hashlib.sha256(cases.read_bytes()).hexdigest(),physicalValidation=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps({k:v for k,v in summary.items() if k!='rawSHA256'},indent=2))

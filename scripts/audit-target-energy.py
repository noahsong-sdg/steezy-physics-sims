"""Reconstruct retained solid/coolant storage and source energy without solver imports."""
import argparse
import json
import math
from pathlib import Path


def audit(source, case, result):
    r,z=result['radialEdgesM'],result['depthEdgesM']; config=source['config']
    if any(not math.isfinite(v) for v in r+z) or any(b<=a for edges in [r,z] for a,b in zip(edges,edges[1:])):
        raise ValueError('Invalid retained geometry.')
    if r[0]!=0 or z[0]!=0 or abs(z[-1]-config['filmThicknessM']-config['backingThicknessM'])>1e-14:
        raise ValueError('Retained geometry differs from source dimensions.')
    nf=config['depthCells']
    if len(z)!=nf+config['backingCells']+1 or abs(z[nf]-config['filmThicknessM'])>1e-14:
        raise ValueError('Retained material interface differs from source.')
    if [s['timeS'] for s in source['history']]!=[s['timeS'] for s in result['history']]:
        raise ValueError('Retained output times differ from source times.')
    coolant=case['coolant'];nc=case['coolantCells'];radius=r[-1];profile=case['beamProfile']
    intercepted=min(1,(radius/profile['radiusM'])**2) if profile['kind']=='top-hat' else 1-math.exp(-radius**2/(2*profile['sigmaM']**2))
    coolant_capacity=coolant['densityKgM3']*math.pi*coolant['diameterM']**2/4*coolant['lengthM']*coolant['heatCapacityJKgK']/nc
    errors=[]; deposited=0.
    for i,row in enumerate(result['history']):
        if i:
            previous=source['history'][i-1]
            deposited+=(row['timeS']-previous['timeS'])*math.fsum(previous['cellDepositedPowerW'])*intercepted
        temperatures=row['temperatureK']
        if len(temperatures)!=len(r)-1 or any(len(t)!=len(z)-1 for t in temperatures) or len(row['coolantK'])!=nc:
            raise ValueError('Retained field shape differs from geometry.')
        terms=[]
        for a,ring in enumerate(temperatures):
            for b,t in enumerate(ring):
                cv=config['filmHeatCapacityJm3K'] if b<nf else config['backingHeatCapacityJm3K']
                terms.append(math.pi*(r[a+1]**2-r[a]**2)*(z[b+1]-z[b])*cv*(t-config['initialK']))
        stored=math.fsum(terms)+coolant_capacity*math.fsum(t-coolant['inletK'] for t in row['coolantK'])
        values=[stored,deposited,row['storedChangeJ'],row['depositedJ'],row['outletHeatJ']]
        if not all(math.isfinite(v) for v in values):raise ValueError('Nonfinite energy record.')
        if abs(max(max(t) for t in temperatures)-row['maximumK'])>1e-8:
            raise ValueError('Reported peak differs from retained temperature field.')
        errors.append(max(abs(stored-row['storedChangeJ']),abs(deposited-row['depositedJ']),abs(deposited-stored-row['outletHeatJ'])))
    tolerance=1e-6*max(1,abs(deposited))
    if max(errors,default=math.inf)>tolerance:raise ValueError('Independent retained-energy audit failed.')
    return dict(passed=True,qualified=False,maximumErrorJ=max(errors),toleranceJ=tolerance,
                scope='Independent storage reconstruction and exact left-held source integration. Outlet heat is a retained solver ledger, not independently integrated internal coolant substeps. No device validation or independent human review.')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for name in ['source','case','thermal','output']:parser.add_argument(name)
    args=parser.parse_args();output=Path(args.output)
    if output.exists():raise FileExistsError(output)
    result=audit(*[json.loads(Path(p).read_text()) for p in [args.source,args.case,args.thermal]])
    output.write_text(json.dumps(result,indent=2)+'\n')

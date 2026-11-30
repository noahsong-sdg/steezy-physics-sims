"""Check the complete joint-input target screen without promoting excluded cases."""
import json
from pathlib import Path
import numpy as np
from joint_operating import ROOT,OUT,sha,scenarios,compare
from coolant import tube_flow


def audit(result):
    if result.get('complete') is not True: raise ValueError('The joint study is incomplete.')
    expected={(b,name,r,flow,k) for b in ['copper','stainless316'] for name,r,flow,k in scenarios()}
    keys=[(c['backing'],c['name'],c['contactM2KPerW'],c['massFlowKgS'],c['conductivityFactor']) for c in result['cases']]
    if len(keys)!=26 or set(keys)!=expected: raise ValueError('Missing, duplicate, stale, or undeclared joint cases.')
    for path,digest in result['SHA256'].items():
        if sha(path)!=digest: raise ValueError(f'Changed joint dependency: {path}')
    admitted=[];excluded=[]
    for case in result['cases']:
        settings=json.loads((ROOT/f"output/graduate-target-joint-20261129/{case['backing']}-joint-2/case.json").read_text())
        if case.get('excluded'):
            if case['massFlowKgS']!=.05 or 'levels' in case: raise ValueError('An excluded case became a prediction.')
            try: tube_flow(settings['coolant'],case['massFlowKgS'])
            except ValueError as error:
                if str(error)!=case['reason']: raise ValueError('The exclusion reason changed.')
            else: raise ValueError('The correlation exclusion did not reproduce.')
            excluded.append(case);continue
        levels=case['levels']
        wanted=[(32,16,.003125),(64,32,.0015625)]+([(128,64,.00078125)] if len(levels)==3 else [])
        if [(l['radialCells'],l['coolantCells'],l['maxStepS']) for l in levels]!=wanted:
            raise ValueError('Stale or missing numerical levels.')
        for level in levels:
            raw=json.loads((OUT/f"{case['backing']}-{case['name']}-{level['radialCells']}.json").read_text())
            if raw!=level: raise ValueError('A retained thermal level changed.')
            if not np.isfinite(level['peakK']).all() or min(level['peakK'])<=0:
                raise ValueError('Nonphysical numerical temperature.')
            if level['maximumResidualJ']>1e-5*max(1.,level['depositedJ']): raise ValueError('Thermal energy audit failed.')
        difference=compare(*levels[-2:])
        if difference!=case['finalDifferenceK'] or difference>=2 or case['numericalPassed'] is not True:
            raise ValueError('Joint thermal refinement failed.')
        admitted.append(case)
    if len(admitted)!=18 or len(excluded)!=8 or result.get('numericalPassed') is not True:
        raise ValueError('Incorrect admitted/excluded accounting.')
    if result.get('qualified') is not False or result.get('appIntegrationAllowed') is not False:
        raise ValueError('The sensitivity screen cannot establish physical admission.')
    summary=dict(verified=True,admittedCases=18,excludedCases=8,backings=[])
    for backing in ['copper','stainless316']:
        rows=[r for r in admitted if r['backing']==backing]
        peaks=[max(r['levels'][-1]['peakK']) for r in rows]
        intervals=[[p-r['finalDifferenceK'],p+r['finalDifferenceK']] for p,r in zip(peaks,rows)]
        summary['backings'].append(dict(backing=backing,peakRangeK=[min(peaks),max(peaks)],
            numericalExpandedRangeK=[min(x[0] for x in intervals),max(x[1] for x in intervals)],
            maximumFinalDifferenceK=max(r['finalDifferenceK'] for r in rows),
            singlePhaseFlaggedCases=sum(r['levels'][-1]['singlePhaseLimitExceeded'] for r in rows),
            baselinePeakK=next(p for p,r in zip(peaks,rows) if r['name']=='baseline')))
    return summary


if __name__=='__main__':
    result=audit(json.loads((OUT/'joint-target.json').read_text()))
    result['jointSHA256']=sha(OUT/'joint-target.json')
    (OUT/'target-audit.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))

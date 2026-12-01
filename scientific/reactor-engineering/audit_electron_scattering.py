"""Check native controls without turning database spread into measurement uncertainty."""
import csv
import json
import re
from pathlib import Path
import sys
import numpy as np
from audit_activation_gap import verify_files
from run_electron_scattering import check_result,sha


def effective_cut(log,requested_um):
    lengths=re.findall(r'Range cuts[^\n]*e-\s+([\d.]+)\s+nm',log)
    energy=re.search(r'Material : backing\n[^\n]*\n[^\n]*Energy thresholds[^\n]*e-\s+([\d.]+)\s+eV',log)
    if not lengths or any(not np.isclose(float(v),requested_um*1000,rtol=1e-12) for v in lengths) or not energy:
        raise ValueError('Missing or incorrect effective production cuts.')
    return float(energy[1])


def measurements(path):
    reference=None;selected=[]
    for line,row in enumerate(csv.reader(Path(path).open()),1):
        if len(row)>2 and row[2].strip() and row[2]!='Reference':reference=row[2].strip()
        try:energy,value=float(row[0]),float(row[1])
        except (ValueError,IndexError):continue
        if energy==10.:
            selected.append(dict(line=line,energyKeV=energy,backscatterCountPerPrimary=value/100,reference=reference))
    if len(selected)!=9 or any(r['reference'] is None for r in selected):raise ValueError('Changed benchmark selection.')
    return selected


def check_matrix(cases):
    actual=[(r['mode'],r['backing'],r['physics'],r['seed'],r['cutUM'],r['stepUM'],r['events']) for r in cases]
    expected={(mode,b,p,s,c,h,n) for mode,b,p,s,c,h,n in actual}
    required=set()
    for b in ('copper','stainless316'):
        for p in ('option4','livermore'):
            for s in (707,808):
                for c,h in ((.1,1.),(.01,1.),(.01,.1)):required.add(('target',b,p,s,c,h,20000))
            required.add(('target',b,p,909,.01,.1,80000))
    for p in ('option4','livermore'):
        for s in (707,808):required.add(('beam','copper',p,s,.01,.1,20000))
    if expected!=required or len(actual)!=len(required):raise ValueError('Incomplete or duplicate native controls.')


def audit(folder,database,output):
    folder=Path(folder).resolve();database=Path(database).resolve();output=Path(output).resolve();output.mkdir(exist_ok=False)
    path=folder/'receipt.json';receipt=json.loads(path.read_text());verify_files(receipt['inputSHA256']);check_matrix(receipt['cases'])
    if receipt['qualified'] or receipt['appIntegrationAllowed']:raise ValueError('Scattering controls cannot qualify the app.')
    checked=[];maximum_residual=0.;inputs={str(path):sha(path),str(database):sha(database)}
    for case in receipt['cases']:
        verify_files({case['result']:case['resultSHA256'],case['log']:case['logSHA256']})
        native=json.loads(Path(case['result']).read_text());summary=check_result(native)
        maximum_residual=max(maximum_residual,native['maxRelativeEnergyResidual'])
        if summary!=case['summary']:raise ValueError('Changed scattering summary.')
        retained={k:v for k,v in case.items() if k not in ('result','log')}
        retained['backingElectronProductionThresholdEV']=effective_cut(Path(case['log']).read_text(),case['cutUM'])
        if case['seed']==909:
            retained['depthFractions']=[r['energyRatio'] for r in native['scores'][:32]]
            retained['depthFractionSE']=[r['ratioSE'] for r in native['scores'][:32]]
        checked.append(retained)
    comparisons=[]
    for b in ('copper','stainless316'):
        for p in ('option4','livermore'):
            rows=[r for r in checked if r['mode']=='target' and r['backing']==b and r['physics']==p]
            final=next(r for r in rows if r['seed']==909)
            for seed in (707,808):
                baseline=next(r for r in rows if r['seed']==seed and r['cutUM']==.1)
                cut=next(r for r in rows if r['seed']==seed and r['cutUM']==.01 and r['stepUM']==1.)
                step=next(r for r in rows if r['seed']==seed and r['stepUM']==.1)
                for label,a,z in (('cut',baseline,cut),('step',cut,step),('history',step,final)):
                    for fraction,error in (('filmFraction','filmSEUpper'),('backingFraction','backingSEUpper'),('escapeFraction','escapeSE')):
                        difference=abs(a['summary'][fraction]-z['summary'][fraction])
                        allowance=.005+3*(a['summary'][error]+z['summary'][error])
                        comparisons.append(dict(backing=b,physics=p,seed=seed,control=label,score=fraction,difference=difference,
                            compatibilityAllowance=allowance,compatible=difference<allowance,
                            resolvesHalfPercent=difference+3*(a['summary'][error]+z['summary'][error])<.005))
    data=measurements(database);low=min(r['backscatterCountPerPrimary'] for r in data);high=max(r['backscatterCountPerPrimary'] for r in data)
    screens=[]
    for row in checked:
        if row['mode']=='beam':screens.append(dict(physics=row['physics'],seed=row['seed'],**row['summary'],withinPublishedSpread=low<=row['summary']['backscatterCountPerPrimary']<=high))
    summary=dict(qualified=False,appIntegrationAllowed=False,numericalControlsCompatible=all(r['compatible'] for r in comparisons),
        halfPercentControlsResolved=all(r['resolvesHalfPercent'] for r in comparisons),
        maximumEventEnergyResidual=maximum_residual,maximumRSSBytes=max(r['maxRSSBytes'] for r in checked),
        cases=checked,comparisons=comparisons,benchmark=dict(doi='10.5281/zenodo.7810951',measurements=data,screens=screens,
            scope='Database comparison only. Reference-specific conditions, thresholds, and experimental uncertainties are not established.'),
        filmDepthEdgesUM=receipt['filmDepthEdgesUM'],backingDepthEdgesUM=receipt['backingDepthEdgesUM'],inputSHA256=inputs)
    (output/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')


if __name__=='__main__':audit(*sys.argv[1:])

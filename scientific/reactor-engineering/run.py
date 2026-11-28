"""Run one declared engineering scenario. Keep full fields local; export a compact review."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
import numpy as np
from thermal import solve
from stress import ThermalStress
from balances import electrical
from beam import envelope


def digest(path):
    with Path(path).open('rb') as stream: return hashlib.file_digest(stream,'sha256').hexdigest()


def run_case(input_path,case_path,output_path):
    output=Path(output_path)
    if output.exists(): raise FileExistsError(output)
    source=json.loads(Path(input_path).read_text())
    case=json.loads(Path(case_path).read_text())
    if source.get('schemaVersion')!='target-engineering-input-v1' or case.get('schemaVersion')!=1:
        raise ValueError('Supply current engineering input and scenario schemas.')
    if source.get('caseSHA256') and source['caseSHA256']!=digest(case_path):
        raise ValueError('The source export belongs to another engineering scenario.')
    output.mkdir(parents=True)
    current=solve(source,case)
    (output/'thermal.json').write_text(json.dumps(current,allow_nan=False)+'\n')
    final=current['history'][-1]
    if max(abs(row['energyResidualJ']) for row in current['history']) > 1e-5*max(1,final['depositedJ']):
        raise ValueError('The coupled thermal energy ledger did not close.')
    stress=ThermalStress(current['radialEdgesM'],current['depthEdgesM'],source['config']['depthCells'],case['elastic'],case['support'])
    indices=sorted({0,len(current['history'])-1,int(np.argmax([row['maximumK'] for row in current['history']]))})
    mechanics=[dict(timeS=current['history'][i]['timeS'],**stress.solve(current['history'][i]['temperatureK'],source['config']['initialK'])) for i in indices]
    (output/'stress.json').write_text(json.dumps(mechanics,allow_nan=False)+'\n')
    refinement=[]
    for count in case['radialRefinement']:
        finer=copy.deepcopy(case);finer['radialCells']=count
        value=solve(source,finer)
        refinement.append(dict(cells=count,peakK=[row['maximumK'] for row in value['history']]))
    time_refinement=[]
    for step in case['timeRefinementS']:
        finer=copy.deepcopy(case);finer['maxStepS']=step
        value=solve(source,finer)
        time_refinement.append(dict(maxStepS=step,peakK=[row['maximumK'] for row in value['history']]))
    def changes(records): return [float(np.max(np.abs(np.array(a['peakK'])-b['peakK']))) for a,b in zip(records,records[1:])]
    spatial,time_errors=changes(refinement),changes(time_refinement)
    if len(spatial)<2 or len(time_errors)<2: raise ValueError('Supply three independent space and time refinement levels.')
    tolerance=case['temperatureGateK']
    if not np.isfinite(tolerance) or tolerance<=0: raise ValueError('Supply a positive temperature gate.')
    converged=all(errors[-1]<tolerance and (errors[-1]<errors[0] or max(errors)<1e-7) for errors in [spatial,time_errors])
    result=dict(schemaVersion=1,id=case['id'],label=case['label'],qualified=False,temperatureConverged=converged,
                maximumK=max(row['maximumK'] for row in current['history']),
                maximumVonMisesPa=max(row['maximumVonMisesPa'] for row in mechanics),
                stressTimesS=[row['timeS'] for row in mechanics],stressPeaksPa=[row['maximumVonMisesPa'] for row in mechanics],
                flow=current['flow'],singlePhaseLimitExceeded=current['singlePhaseLimitExceeded'],
                interceptedFraction=current['interceptedFraction'],scope=current['scope'],
                balances=electrical(source,current,case['electrical']),
                beam=envelope(source['source'],case['beamline']),
                beamlineCoupling='Independent delivery screen; it does not replace the accepted target source.',
                curve=dict(timeS=[row['timeS'] for row in current['history']],maximumK=[row['maximumK'] for row in current['history']],
                           outletK=[row['coolantK'][-1] for row in current['history']]),
                energyResidualJ=final['energyResidualJ'],
                convergence=dict(observable='retained-time maximum solid temperature',radialErrorsK=spatial,timeErrorsK=time_errors,
                                 temperatureGateK=tolerance,spatialLevels=case['radialRefinement'],timeLevelsS=case['timeRefinementS']),
                inputs=case,source=source['source'],target=source['config'],
                provenance=dict(inputSHA256=digest(input_path),caseSHA256=digest(case_path),
                    numericalBackend=current['numericalBackend'],
                    sourceSHA256={p.name:digest(p) for p in sorted(Path(__file__).parent.glob('*.py'))}))
    (output/'summary.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('input');p.add_argument('case');p.add_argument('output')
    args=p.parse_args();r=run_case(args.input,args.case,args.output)
    print(json.dumps({k:r[k] for k in ['id','qualified','temperatureConverged','maximumK','maximumVonMisesPa','energyResidualJ']},indent=2))

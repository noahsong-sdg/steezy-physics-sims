"""Native thermal checks for a cellwise charged-deposition comparison."""
import argparse
from copy import deepcopy
import json
from pathlib import Path
import numpy as np
from decay_envelope import cell_deposition_bound
from radiation_accounting import sha
from spatial_decay import verify_dependencies
from thermal import write_case as base_case,exact_steady,run_case


def write_case(directory,source,power,cells,steps=None):
    isolated=deepcopy(source)
    for row in isolated['bins']:row['chargedHeatW']=0
    isolated['result']['transmittedBeamPowerW']=0
    data=dict(neutronW=[0]*16,otherW=[0]*16,residualFilmUpperW=0)
    comparison=cell_deposition_bound(source,power,cells,cells)
    record=base_case(directory,isolated,data,cells,steps)
    edges=np.asarray(record['edgesM']);area=record['areaM2']
    q=np.asarray(comparison['cellPowerUpperW'])/(area*np.diff(edges))
    old_q=np.asarray(record['cellPowerW'])/(area*np.diff(edges))
    def xy(values):return ' '.join(f'{x:.17g} {v:.17g}' for x,v in zip(edges,np.r_[values,values[-1]]))
    path=directory/'thermal.i';text=path.read_text()
    old=f"xy_data = '{xy(old_q)}'";pulse="expression = 'if(t<=10,1,0)'"
    if text.count(old)!=1 or text.count(pulse)!=1:raise ValueError('The base thermal source definition changed.')
    text=text.replace(old,f"xy_data = '{xy(q)}'").replace(pulse,"expression = '1'")
    if steps is not None:
        if text.count('scheme = bdf2')!=1:raise ValueError('The base thermal time scheme changed.')
        # BDF2 can overshoot a steady comparison. Use a damping scheme for
        # this bound check, and verify its time refinement independently.
        text=text.replace('scheme = bdf2','scheme = implicit-euler')
    path.write_text(text)
    exact=exact_steady(edges,np.full(2*cells,power),0,0,source)
    if abs(exact[0]-comparison['temperatureUpperK'])>1e-12*max(1,exact[0]):
        raise ValueError('Inconsistent analytical cell comparison.')
    record.update(cellPowerW=comparison['cellPowerUpperW'],exactSteadyRiseK=exact.tolist(),
        comparisonPowerPerCellW=power,qualified=False,
        scope='Constant full charged-emission bound in every cell. Deliberate energy overcount for a cell-averaged comparison, not a physical deposition prediction.')
    (directory/'case.json').write_text(json.dumps(record,indent=2)+'\n')
    return record


def run(bound_path,source_path,directory,cells,steps=None):
    directory=Path(directory);bound_path=Path(bound_path);source_path=Path(source_path)
    bound=json.loads(bound_path.read_text());verify_dependencies(bound,bound_path.parent)
    if bound['inputSHA256'].get(str(source_path))!=sha(source_path):raise ValueError('The bound belongs to another source.')
    source=json.loads(source_path.read_text())
    record=write_case(directory,source,bound['chargedEmissionUpperW'],cells,steps)
    dependencies=[bound_path,source_path,Path(__file__),Path(__file__).with_name('thermal.py'),Path(__file__).with_name('decay_envelope.py')]
    inputs={str(p):sha(p) for p in dependencies}
    (directory/'comparison-input.json').write_text(json.dumps(dict(qualified=False,inputSHA256=inputs),indent=2)+'\n')
    rows=run_case(directory);exact=record['exactSteadyRiseK'][0]
    # Direct linear solves should reproduce the exact nodal steady solution.
    # The floor is 0.1 picokelvin, far below the project's millikelvin budget.
    allowance=1e-13+abs(exact)*1e-8
    peaks=[r['maximum_rise'] for r in rows]
    within_bound=min(peaks)>=-allowance and max(peaks)<=exact+allowance
    steady_match=steps is not None or abs(peaks[-1]-exact)<=allowance
    result=dict(qualified=False,cellsPerLayer=cells,timeStepsPerInterval=steps,timeScheme='implicit-euler' if steps else None,
        analyticalSteadyUpperK=exact,nativeMaximumK=max(peaks),nativeTerminalK=peaks[-1],
        terminalGapToSteadyK=exact-peaks[-1],comparisonAllowanceK=allowance,
        withinSteadyBound=within_bound,steadyMatch=steady_match,inputSHA256=inputs)
    verify_dependencies(result,directory)
    (directory/'comparison-results.json').write_text(json.dumps(result,indent=2)+'\n')
    if not within_bound or not steady_match:raise ValueError('The native charged-deposition comparison failed.')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for name in ['bound','source','directory']:parser.add_argument(name)
    parser.add_argument('--cells',type=int,default=8);parser.add_argument('--steps',type=int)
    args=parser.parse_args();run(args.bound,args.source,args.directory,args.cells,args.steps)

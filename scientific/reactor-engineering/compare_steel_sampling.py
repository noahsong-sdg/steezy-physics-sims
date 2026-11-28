"""Compare sampling cost and independent seeds without qualifying noisy tails."""
import argparse
import json
from pathlib import Path
import re
import numpy as np
import openmc
from official_fng import compare,sha


def report(archive,root,output):
    archive,root,output=map(Path,[archive,root,output])
    if output.exists():raise FileExistsError(output)
    records=[];inputs={}
    for name in ['fng-focused-1101','fng-focused-1201','fng-bounded-1401','fng-bounded-1501']:
        directory=root/name;manifest=json.loads((directory/'official-model.json').read_text())
        termination=directory/'termination.json'
        if termination.exists():
            status=json.loads(termination.read_text())
            if status['status']!='terminated':raise ValueError('Unknown incomplete-run status.')
            records.append(dict(run=name,**status))
            for p in [termination,directory/'official-model.json',directory/'run.log']:inputs[str(p.resolve())]=sha(p)
            continue
        packet=compare(archive,directory)
        with openmc.StatePoint(directory/'statepoint.40.h5') as state:
            if state.seed!=manifest['seed'] or state.n_particles*state.n_batches!=manifest['histories']:
                raise ValueError('Native statepoint differs from the requested sampling run.')
        log=directory/'run.log';runtime=float(re.search(r'Total time elapsed\s*=\s*([\d.e+-]+)',log.read_text()).group(1))
        deep=[dict(r,precisionCostFigure=1/(r['relativeMCSE']**2*runtime) if r['relativeMCSE'] else None) for r in packet['rows'] if r['group']==1 and r['cell'] in [308,331,363,386,398]]
        records.append(dict(run=name,histories=manifest['histories'],seed=manifest['seed'],runtimeS=runtime,zeroScores=sum(not r['positiveScore'] for r in packet['rows']),deep=deep))
        for p in [directory/'official-comparison.json',directory/'official-model.json',log]:inputs[str(p.resolve())]=sha(p)
    one,two=records[-2:];checks=[]
    for a,b in zip(one['deep'],two['deep']):
        if (a['cell'],a['foil'])!=(b['cell'],b['foil']):raise ValueError('Independent-seed responses differ.')
        combined=float(np.hypot(a['calculatedSE'],b['calculatedSE']))
        checks.append(dict(cell=a['cell'],foil=a['foil'],difference=float(abs(a['calculated']-b['calculated'])),combinedSE=combined,
            fiveSEConsistencyPassed=bool(abs(a['calculated']-b['calculated'])<=5*combined)))
    result=dict(qualified=False,deepDetectorConverged=False,records=records,independentSeedChecks=checks,inputSHA256=inputs,
        interpretation='Cost and five-SE seed diagnostics only. Small estimated error at an unstable low mean is not convergence. Profiles differ between trials; no isolated history-refinement claim. Missing measurements remain absent.')
    output.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n');return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ['archive','root','output']:p.add_argument(k)
    a=p.parse_args();report(a.archive,a.root,a.output)

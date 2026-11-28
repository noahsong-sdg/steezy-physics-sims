"""Independent coolant, solid-depth and radial mechanics checks at a fixed source."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
import numpy as np
from thermal import solve
from sensitivity import metrics


def split_depth(source,factor):
    if not isinstance(factor,int) or factor<1: raise ValueError('Positive integer refinement required.')
    out=copy.deepcopy(source);c=source['config'];nf,nb=c['depthCells'],c['backingCells']
    edges=lambda n,m:np.r_[np.linspace(0,c['filmThicknessM'],n+1),c['filmThicknessM']+c['backingThicknessM']*(np.arange(1,m+1)/m)**2]
    old,new=edges(nf,nb),edges(nf*factor,nb*factor)
    overlap=np.maximum(0,np.minimum(new[1:,None],old[None,1:])-np.maximum(new[:-1,None],old[None,:-1]))
    fractions=overlap/np.diff(old)[None,:]
    if not np.allclose(fractions.sum(axis=0),1,atol=1e-12): raise ValueError('Depth remapping lost deposited power.')
    out['config']['depthCells']*=factor;out['config']['backingCells']*=factor
    for row in out['history']:
        row['cellDepositedPowerW']=(fractions@row['cellDepositedPowerW']).tolist()
    return out


def assess(input_path,case_path,output):
    output=Path(output)
    if output.exists(): raise FileExistsError(output)
    source=json.loads(Path(input_path).read_text());case=json.loads(Path(case_path).read_text())
    if source.get('schemaVersion')!='target-engineering-input-v1': raise ValueError('Current source export required.')
    digest=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
    if source.get('caseSHA256')!=digest(case_path): raise ValueError('Source and baseline case identities differ.')
    output.mkdir(parents=True);records={}
    for dimension in ['coolant','depth','radial']:
        rows=[]
        for factor in [1,2,4]:
            s=split_depth(source,factor) if dimension=='depth' else source
            c=copy.deepcopy(case)
            if dimension=='coolant': c['coolantCells']*=factor
            if dimension=='radial': c['radialCells']*=factor
            result=solve(s,c);row=dict(factor=factor,**metrics(s,c,result),peakCurveK=[r['maximumK'] for r in result['history']])
            rows.append(row);print(case['id'],dimension,factor,row['maximumK'],row['sampledMaximumVonMisesPa'],flush=True)
        changes=[max(abs(a-b) for a,b in zip(x['peakCurveK'],y['peakCurveK'])) for x,y in zip(rows,rows[1:])]
        stress=[abs(y['sampledMaximumVonMisesPa']-x['sampledMaximumVonMisesPa'])/max(y['sampledMaximumVonMisesPa'],1) for x,y in zip(rows,rows[1:])]
        records[dimension]=dict(levels=rows,temperatureDifferencesK=changes,sampledStressRelativeDifferences=stress,
            temperatureScreenPassed=changes[-1]<case['temperatureGateK'],stressScreenPassed=stress[-1]<.05)
    packet=dict(schemaVersion=1,qualified=False,backing=case['id'],checks=records,temperatureGateK=case['temperatureGateK'],stressRelativeGate=.05,
        provenance=dict(inputSHA256=digest(input_path),caseSHA256=digest(case_path),codeSHA256={p.name:digest(p) for p in Path(__file__).parent.glob('*.py')}),
        scope='Three independent space directions; sampled stress at initial, peak-temperature and final times. Depth remapping conserves the fixed piecewise source. No source-physics convergence, stress-time maximum, material or device qualification.')
    (output/'summary.json').write_text(json.dumps(packet,indent=2,allow_nan=False)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('input');p.add_argument('case');p.add_argument('output');a=p.parse_args();assess(a.input,a.case,a.output)

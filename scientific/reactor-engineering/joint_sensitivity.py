"""Two combined assumption cases. These are not global bounds or probabilities."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
from thermal import solve
from sensitivity import metrics


def campaign(input_path,case_path,output):
    output=Path(output)
    if output.exists(): raise FileExistsError(output)
    source=json.loads(Path(input_path).read_text());case=json.loads(Path(case_path).read_text())
    sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
    if source.get('caseSHA256')!=sha(case_path): raise ValueError('Baseline source/scenario identities differ.')
    output.mkdir(parents=True);rows=[]
    for name,narrow in [('concentrated-low-cooling',True),('broad-high-cooling',False)]:
        s,c=copy.deepcopy(source),copy.deepcopy(case)
        c['radialCells']=32;c['maxStepS']=.003125;c['coolantCells']=32
        c['beamProfile']['radiusM']*=.7 if narrow else 1.2
        c['coolant']['massFlowKgS']=.075 if narrow else .2
        s['config']['backingConductivityWMK']*=.5 if narrow else 2
        s['config']['filmConductivityWMK']=1 if narrow else 10
        s['config']['contactResistanceM2KPerW']=1e-4 if narrow else 0
        result=solve(s,c);record=dict(id=name,**metrics(s,c,result),case=c,sourceConfig=s['config'])
        errors={}
        for direction in ['radial','time','coolant']:
            finer=copy.deepcopy(c)
            if direction=='radial': finer['radialCells']*=2
            if direction=='time': finer['maxStepS']/=2
            if direction=='coolant': finer['coolantCells']*=2
            refined=solve(s,finer)
            errors[direction]=max(abs(a['maximumK']-b['maximumK']) for a,b in zip(result['history'],refined['history']))
        record['temperatureDifferencesK']=errors
        record['temperatureScreenPassed']=max(errors.values())<c['temperatureGateK']
        rows.append(record);print(case['id'],name,record['maximumK'],errors,flush=True)
    (output/'summary.json').write_text(json.dumps(dict(schemaVersion=1,qualified=False,backing=case['id'],records=rows,
        provenance=dict(inputSHA256=sha(input_path),caseSHA256=sha(case_path),codeSHA256={p.name:sha(p) for p in Path(__file__).parent.glob('*.py')}),
        scope='Two combined assumed cases with fixed depth source. Not a global envelope, optimized design, lifetime prediction or probability distribution.'),indent=2,allow_nan=False)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('input');p.add_argument('case');p.add_argument('output');a=p.parse_args();campaign(a.input,a.case,a.output)

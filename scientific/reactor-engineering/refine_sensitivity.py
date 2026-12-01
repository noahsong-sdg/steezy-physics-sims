"""Refine failed sensitivity points without changing the original temperature gate."""
import argparse
import copy
import json
from pathlib import Path
from thermal import solve
from sensitivity import metrics


def refine(directory,source_path,output):
    directory,output=Path(directory),Path(output)
    if output.exists(): raise FileExistsError(output)
    source=json.loads(Path(source_path).read_text())
    summary=json.loads((directory/'summary.json').read_text())
    output.mkdir(parents=True)
    records=[]
    for entry in summary['records']:
        if entry['temperatureScreenPassed']: continue
        saved=json.loads((directory/(entry['id']+'.json')).read_text())
        s=copy.deepcopy(source);s['config']=saved['sourceConfig'];c=saved['case']
        c['maxStepS']/=2;c['radialCells']*=2
        base=solve(s,c)
        time=copy.deepcopy(c);time['maxStepS']/=2
        space=copy.deepcopy(c);space['radialCells']*=2
        fine_time,fine_space=solve(s,time),solve(s,space)
        diff=lambda result:max(abs(a['maximumK']-b['maximumK']) for a,b in zip(base['history'],result['history']))
        row=dict(id=entry['id'],**metrics(s,c,base),timeDifferenceK=diff(fine_time),radialDifferenceK=diff(fine_space),
                 maxStepS=c['maxStepS'],radialCells=c['radialCells'],temperatureGateK=c['temperatureGateK'])
        row['temperatureScreenPassed']=max(row['timeDifferenceK'],row['radialDifferenceK'])<c['temperatureGateK']
        records.append(row);print(summary['backing'],row['id'],row['temperatureScreenPassed'],flush=True)
    (output/'summary.json').write_text(json.dumps(dict(schemaVersion=1,qualified=False,backing=summary['backing'],records=records,
        scope='Independent finer temperature screening of failed points; fixed depth source. No stress convergence or material phase validation.'),indent=2,allow_nan=False)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('directory');p.add_argument('source');p.add_argument('output');a=p.parse_args()
    refine(a.directory,a.source,a.output)

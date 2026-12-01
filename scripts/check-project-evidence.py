"""Report current project gates without treating numerical checks as validation."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]


def assess(registry, root):
    if registry.get('schemaVersion')!=1 or not registry.get('gates'):
        raise ValueError('A current nonempty acceptance registry is required.')
    ids=[g['id'] for g in registry['gates']]
    if len(ids)!=len(set(ids)):raise ValueError('Acceptance gate IDs must be unique.')
    results=[]
    for gate in registry['gates']:
        row=dict(id=gate['id'],label=gate['label'],status='pending')
        if gate['evidence'] is not None:
            if gate.get('expected') is not True:raise ValueError('A passing gate requires an explicit boolean true result.')
            path=Path(root)/gate['evidence'];row['path']=gate['evidence']
            if not path.is_file():row['status']='missing'
            else:
                raw=path.read_bytes();record=json.loads(raw)
                row['sha256']=hashlib.sha256(raw).hexdigest()
                value=record.get(gate['field']);row['observed']=value
                if 'status' in record and record['status']!='complete':row['status']='incomplete'
                elif value is True:row['status']='passed'
                elif value is False:row['status']='failed'
                else:row['status']='invalid'
        results.append(row)
    return dict(schemaVersion=1,allAcceptanceGatesPassed=all(r['status']=='passed' for r in results),
                gates=results,scope='Checks retained gate records, not a new experiment or solver validation. Missing evidence, incomplete runs and nonboolean results never pass.')


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('output');parser.add_argument('--require-complete',action='store_true')
    args=parser.parse_args();output=Path(args.output)
    if output.exists():raise FileExistsError(output)
    registry=ROOT/'web-assets/marathon-reference/model-scope.json'
    result=assess(json.loads(registry.read_text()),ROOT)
    result['registrySHA256']=hashlib.sha256(registry.read_bytes()).hexdigest()
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({r['id']:r['status'] for r in result['gates']},indent=2))
    if args.require_complete and not result['allAcceptanceGatesPassed']:raise SystemExit(2)

"""Apply the final temperature criterion to the retained input sweep."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
import time
from joint_operating import ROOT,change_interface,compare
from joint_nuclear import validate_identities
from audit_joint_nuclear import audit as audit_nuclear
from thermal import solve
from coolant import tube_flow
from combined_delivered import sha
from rust_assembly import load_library,ROOT as NATIVE

PARENT=ROOT/'output/graduate-decision-closure-20261130'
LEVELS=((128,64,.000390625),(256,128,.0001953125))


def run(folder):
    folder=Path(folder).resolve();folder.mkdir(parents=True,exist_ok=False)
    parent=json.loads((PARENT/'joint-target.json').read_text())
    validate_identities(parent['SHA256'])
    nuclear=ROOT/'output/graduate-joint-nuclear-20261130/joint-nuclear.json'
    audit_nuclear(json.loads(nuclear.read_text()))
    _,backend=load_library('rust-thermal-FV-v1')
    source=Path(__file__).parent
    paths=[Path(__file__),source/'thermal.py',source/'joint_operating.py',source/'coolant.py',source/'rust_thermal.py',source/'rust_assembly.py',
           ROOT/'docs/requirements/studies/S-02-STRICT-JOINT.md',PARENT/'joint-target.json',nuclear]
    paths += [NATIVE/p for p in ('src/lib.rs','src/thermal.rs','Cargo.toml','rust-toolchain.toml')]
    record=dict(status='RUNNING',qualified=False,appIntegrationAllowed=False,cases=[],excluded=[r for r in parent['cases'] if r.get('excluded')],
                numericalBackend=backend,sourceRevision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
                sha256={str(p.relative_to(ROOT)):sha(p) for p in paths})
    receipt=folder/'campaign.json'
    def save():receipt.write_text(json.dumps(record,indent=2)+'\n')
    save()
    for row in parent['cases']:
        if row.get('excluded'):continue
        backing,name=row['backing'],row['name']
        old=ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2'
        for file in ('input.json','case.json'):
            path=old/file;record['sha256'][str(path.relative_to(ROOT))]=sha(path)
        original=json.loads((old/'input.json').read_text());settings=json.loads((old/'case.json').read_text())
        source_run=change_interface(original,row['contactM2KPerW'],row['conductivityFactor'])
        settings['coolant']['massFlowKgS']=row['massFlowKgS']
        tube_flow(settings['coolant'],row['massFlowKgS'])
        item=dict(backing=backing,name=name,contactM2KPerW=row['contactM2KPerW'],massFlowKgS=row['massFlowKgS'],conductivityFactor=row['conductivityFactor'],levels=[])
        record['cases'].append(item);save()
        for nr,nc,dt in LEVELS:
            case=deepcopy(settings);case.update(radialCells=nr,coolantCells=nc,maxStepS=dt)
            start=time.monotonic()
            response=solve(source_run,case,retain_fields=False)
            h=response['history'];energy=max(r['depositedJ'] for r in h);residual=max(abs(r['energyResidualJ']) for r in h)
            result=dict(radialCells=nr,coolantCells=nc,maxStepS=dt,elapsedS=time.monotonic()-start,
                        timesS=[r['timeS'] for r in h],peakK=[r['maximumK'] for r in h],
                        maximumResidualJ=residual,depositedJ=energy,energyPassed=residual<1e-5*max(1,energy),
                        singlePhaseLimitExceeded=response['singlePhaseLimitExceeded'],numericalBackend=response['numericalBackend'])
            path=folder/f'{backing}-{name}-{nr}.json'
            with path.open('x') as stream:json.dump(result,stream,indent=2);stream.write('\n')
            record['sha256'][str(path.relative_to(ROOT))]=sha(path)
            item['levels'].append(result);save()
            print(backing,name,nr,'seconds',result['elapsedS'],'peak K',max(result['peakK']),flush=True)
        item['finalDifferenceK']=compare(*item['levels'])
        item['numericalPassed']=item['finalDifferenceK']<.05 and all(r['energyPassed'] for r in item['levels'])
        save()
    validate_identities({str(ROOT/p):h for p,h in record['sha256'].items()})
    record['status']='NUMERICAL_PASS' if all(c['numericalPassed'] for c in record['cases']) else 'NUMERICAL_LIMIT'
    save()


if __name__=='__main__':run(sys.argv[1])

"""Check delayed-temperature significance under two explicit deposition hypotheses."""
from copy import deepcopy
import gzip
import json
from pathlib import Path
import sys
import numpy as np
from thermal import solve, grids
from combined_delivered import remap
from current_inventory_transport import ROOT, sha, verify
from current_decay_photons import load_history

LEVELS=[(32,8,16,16,.003125),(64,16,32,32,.0015625),(128,32,64,64,.00078125)]


def regional_envelope(histories):
    fields=[]
    for receipt in histories:
        for level in (1,2):
            _,row,history=load_history(receipt,level)
            if row['branchOmissionProbabilityUpper']>1e-9:
                raise ValueError('The residual-branch unsupported-path gate fails.')
            fields.append([r['branchEmissionUpper']['recoverableEmissionUpperW'] for r in history['regions']])
    field=np.max(fields,axis=0).reshape(2,32)
    if not np.isfinite(field).all() or (field<0).any():
        raise ValueError('Invalid regional emission envelope.')
    return field


def deposition_fields(record,field):
    concentrated=np.zeros_like(field)
    volumes=np.asarray(record['volumesCM3']).reshape(2,32)[0,:16]
    concentrated[0,:16]=float(field.sum())*volumes/volumes.sum()
    if not np.isclose(concentrated.sum(),field.sum(),rtol=1e-12,atol=1e-18):
        raise ValueError('The concentrated deposition loses energy.')
    return {'local uniform emission':field,'whole emission in footprint film':concentrated}


def main(folder):
    folder=Path(folder).resolve();folder.mkdir(exist_ok=False)
    paths=[Path(__file__).resolve(),ROOT/'docs/requirements/studies/S-02-CURRENT-DELAY-THERMAL.md',
        Path(__file__).with_name('thermal.py'),Path(__file__).with_name('rust_thermal.py'),Path(__file__).with_name('combined_delivered.py')]
    result=dict(status='RUNNING',qualified=False,appIntegrationAllowed=False,cases=[],inputSHA256={})
    def save():
        for p in paths:
            result['inputSHA256'].setdefault(str(p),sha(p))
        verify(result['inputSHA256'])
        (folder/'campaign.json').write_text(json.dumps(result,indent=2)+'\n')
    for backing in ('copper','stainless316'):
        suffix='-v3' if backing=='stainless316' else ''
        histories=[ROOT/f'output/current-inventory-history-{backing}-s{s}{suffix}-20261130/receipt.json' for s in (707,808)]
        paths+=histories
        field=regional_envelope(histories)
        record_path=ROOT/f'output/current-inventory-transport-20261130/{backing}-s808/activation.json'
        record=json.loads(record_path.read_text());verify(record['inputSHA256']);paths.append(record_path)
        coordinates=dict(rM=(np.asarray(record['rCM'])/100).tolist(),zM=(np.asarray(record['zCM'])/100).tolist())
        base=ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2'
        paths += [base/'input.json',base/'case.json']
        source=json.loads((base/'input.json').read_text());settings=json.loads((base/'case.json').read_text())
        snapshot=ROOT/f'output/graduate-study-losses-20261130/transport-v2/{backing}-r4-z16-s101/baseline/source.json'
        paths.append(snapshot)
        if source['source']!=json.loads(snapshot.read_text())['beam']:
            raise ValueError('Thermal and inventory beam identities differ.')
        save()
        for capacity in (50000.,100000.):
            for hypothesis,power in deposition_fields(record,field).items():
                rows=[]
                for nr,nf,nb,nc,dt in LEVELS:
                    run=deepcopy(source);run['config'].update(depthCells=nf,backingCells=nb,filmHeatCapacityJm3K=capacity,initialK=settings['coolant']['inletK'])
                    for row in run['history']:
                        row['cellDepositedPowerW']=[0.]*(nf+nb);row['assemblyHeatW']=0.
                    case=dict(settings,radialCells=nr,coolantCells=nc,maxStepS=dt)
                    r,z,*_=grids(run,case);mapped=remap(coordinates,power,r,z)
                    added=np.broadcast_to(mapped,(len(run['history']),*mapped.shape)).copy()
                    response=solve(run,case,additional_power=added,retain_fields=False)
                    history=response['history'];times=[h['timeS'] for h in history]
                    expected=float(power.sum()*times[-1]);residual=max(abs(h['energyResidualJ']) for h in history)
                    integral=abs(history[-1]['depositedJ']-expected)
                    if max(residual,integral)>1e-8*max(1,expected):
                        raise ValueError('Delayed thermal energy balance fails.')
                    rows.append(dict(radialCells=nr,filmCells=nf,backingCells=nb,coolantCells=nc,maxStepS=dt,timesS=times,
                        riseK=[h['maximumK']-case['coolant']['inletK'] for h in history],powerW=float(power.sum()),
                        energyResidualJ=residual,energyIntegralDifferenceJ=integral,numericalBackend=response['numericalBackend']))
                    print(backing,capacity,hypothesis,nr,max(rows[-1]['riseK']),flush=True)
                difference=float(np.max(abs(np.subtract(rows[-1]['riseK'],rows[-2]['riseK']))))
                result['cases'].append(dict(backing=backing,filmCapacityJm3K=capacity,hypothesis=hypothesis,levels=rows,
                    differenceK=difference,numericalPassed=difference<.005));save()
    verify(result['inputSHA256'])
    result['status']='CONDITIONAL_NUMERICAL_PASS' if all(c['numericalPassed'] for c in result['cases']) else 'NUMERICAL_LIMIT'
    save()


if __name__=='__main__':main(sys.argv[1])

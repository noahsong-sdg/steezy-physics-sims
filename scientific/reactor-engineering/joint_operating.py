"""Joint assumed-input target sensitivity with explicit numerical intervals."""
from copy import deepcopy
import hashlib
import itertools
import json
from pathlib import Path
import numpy as np
from thermal import solve
from coolant import tube_flow

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-decision-closure-20261130'


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def scenarios():
    return [('baseline',0.,.1,1.)]+[(f'corner-{i}',r,flow,k) for i,(r,flow,k) in enumerate(
        itertools.product([0.,1e-4],[.05,.1,.075],[.8,1.2]))]


def compare(left,right):
    if left['timesS']!=right['timesS']:
        raise ValueError('The thermal comparison needs common source times.')
    return float(np.max(np.abs(np.array(left['peakK'])-right['peakK'])))



def change_interface(source,contact,conductivity):
    """Preserve the interface source while changing its finite-volume split."""
    run=deepcopy(source)
    old=source['config'];new=run['config'];nf=old['depthCells']
    left=old['filmThicknessM']/nf/(2*old['filmConductivityWMK'])+old['contactResistanceM2KPerW']
    right=old['backingThicknessM']/old['backingCells']**2/(2*old['backingConductivityWMK'])
    old_right=left/(left+right)
    new['contactResistanceM2KPerW']=contact
    new['backingConductivityWMK']*=conductivity
    left_new=old['filmThicknessM']/nf/(2*old['filmConductivityWMK'])+contact
    right_new=right/conductivity
    new_right=left_new/(left_new+right_new)
    for row in run['history']:
        power=row['cellDepositedPowerW']
        if any(value!=0 for value in power[nf+1:]):
            raise ValueError('Interface repartition requires the declared zero-range backing source.')
        interface=power[nf]/old_right
        film_volume=power[nf-1]-interface*(1-old_right)
        if film_volume<0: raise ValueError('The retained interface source is inconsistent.')
        power[nf-1]=film_volume+interface*(1-new_right)
        power[nf]=interface*new_right
        if abs(sum(power)-row['assemblyHeatW'])>1e-8*max(1,row['assemblyHeatW']):
            raise ValueError('Interface repartition lost deposited power.')
    return run


def main():
    retained = ROOT/'output/graduate-target-joint-20261129'
    previous = json.loads((retained/'campaign.json').read_text())
    result = dict(complete=False,qualified=False,appIntegrationAllowed=False,cases=[],SHA256={})
    for backing in ['copper','stainless316']:
        folder = retained/f'{backing}-joint-2'
        identity = next(r for r in previous['jointCases'] if r['backing']==backing and r['level']==2)
        for name,key in [('input.json','inputSHA256'),('case.json','caseSHA256')]:
            if sha(folder/name)!=identity[key]: raise ValueError('The retained delivered source changed.')
        source = json.loads((folder/'input.json').read_text())
        settings = json.loads((folder/'case.json').read_text())
        for name,contact,flow,conductivity in scenarios():
            levels=[]
            # Check the correlation domain before the expensive thermal solve.
            coolant=deepcopy(settings['coolant'])
            try:
                tube_flow(coolant,flow)
            except ValueError as error:
                result['cases'].append(dict(backing=backing,name=name,contactM2KPerW=contact,
                    massFlowKgS=flow,conductivityFactor=conductivity,excluded=True,reason=str(error)))
                (OUT/'joint-target.json').write_text(json.dumps(result,indent=2)+'\n')
                continue
            for nr,nc,dt in [(32,16,.003125),(64,32,.0015625),(128,64,.00078125)]:
                if nr==128 and compare(*levels)<2.: break
                run,case = change_interface(source,contact,conductivity),deepcopy(settings)
                case.update(radialCells=nr,coolantCells=nc,maxStepS=dt)
                case['coolant']['massFlowKgS']=flow
                response=solve(run,case,retain_fields=False)
                energy=max(h['depositedJ'] for h in response['history'])
                residual=max(abs(h['energyResidualJ']) for h in response['history'])
                if residual>1e-5*max(1.,energy): raise ValueError('The joint-case energy ledger failed.')
                row=dict(radialCells=nr,coolantCells=nc,maxStepS=dt,
                    timesS=[h['timeS'] for h in response['history']],peakK=[h['maximumK'] for h in response['history']],
                    peakCoolantK=max(max(h['coolantK']) for h in response['history']),
                    singlePhaseLimitExceeded=response['singlePhaseLimitExceeded'],flow=response['flow'],
                    maximumResidualJ=residual,depositedJ=energy)
                levels.append(row)
                (OUT/f'{backing}-{name}-{nr}.json').write_text(json.dumps(row,indent=2)+'\n')
                print(backing,name,nr,'peak K',max(row['peakK']),flush=True)
            difference=compare(*levels[-2:])
            result['cases'].append(dict(backing=backing,name=name,contactM2KPerW=contact,massFlowKgS=flow,
                conductivityFactor=conductivity,levels=levels,finalDifferenceK=difference,numericalPassed=difference<2.))
            for path in [folder/'input.json',folder/'case.json',retained/'campaign.json',Path(__file__),Path(__file__).with_name('thermal.py')]:
                result['SHA256'][str(path)]=sha(path)
            (OUT/'joint-target.json').write_text(json.dumps(result,indent=2)+'\n')
    result['complete']=True
    result['numericalPassed']=all(c['numericalPassed'] for c in result['cases'] if not c.get('excluded'))
    (OUT/'joint-target.json').write_text(json.dumps(result,indent=2)+'\n')
    if not result['numericalPassed']: raise SystemExit(1)


if __name__=='__main__': main()

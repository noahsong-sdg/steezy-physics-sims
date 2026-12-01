"""Prompt nuclear increments for each admitted joint thermal operator."""
from copy import deepcopy
import json
from pathlib import Path
import numpy as np
from thermal import solve,grids
from combined_delivered import sha,remap
from joint_operating import change_interface

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/graduate-joint-nuclear-20261130'
JOINT=ROOT/'output/graduate-decision-closure-20261130'
TRANSPORT=ROOT/'output/graduate-study-losses-20261130/transport-v2'


def envelope(rows):
    if len(rows)!=2 or {r['seed'] for r in rows}!={101,202}:
        raise ValueError('Require both fine independent source seeds.')
    neutron=np.mean([r['neutronW'] for r in rows],axis=0)
    neutron_se=np.sqrt(sum(np.asarray(r['neutronSEW'])**2 for r in rows))/2
    secondary=sum(r['otherTotalW'] for r in rows)/2
    secondary_se=np.sqrt(sum(r['otherTotalConservativeSEW']**2 for r in rows))/2
    return neutron+5*neutron_se+secondary+5*secondary_se


def validate_identities(record):
    for path,digest in record.items():
        if sha(path)!=digest: raise ValueError(f'Changed study identity: {path}')


def main():
    path=OUT/'joint-nuclear.json'
    if path.exists(): raise FileExistsError('Preserve the existing campaign before another run.')
    joint=json.loads((JOINT/'joint-target.json').read_text())
    transport=json.loads((TRANSPORT/'transport.json').read_text())
    audited=json.loads((JOINT/'target-audit.json').read_text())
    nuclear_audit=json.loads((ROOT/'output/graduate-study-losses-20261130/independent-verification.json').read_text())
    if not joint.get('complete') or not transport.get('complete') or audited['jointSHA256']!=sha(JOINT/'joint-target.json'):
        raise ValueError('Require complete and audited parent studies.')
    if nuclear_audit['transportSHA256']!=sha(TRANSPORT/'transport.json'):
        raise ValueError('The audited transport summary changed.')
    validate_identities(joint['SHA256']);validate_identities(transport['dependencies'])
    for row in transport['runs']:
        folder=TRANSPORT/f"{row['backing']}-r{row['rings']}-z{row['depth']}-s{row['seed']}"
        validate_identities({str(folder/name):digest for name,digest in row['artifactSHA256'].items()})
    paths=[JOINT/'joint-target.json',JOINT/'target-audit.json',TRANSPORT/'transport.json',Path(__file__),
        Path(__file__).with_name('thermal.py'),Path(__file__).with_name('combined_delivered.py'),
        Path(__file__).with_name('joint_operating.py')]
    result=dict(complete=False,qualified=False,appIntegrationAllowed=False,cases=[],
        excluded=[r for r in joint['cases'] if r.get('excluded')],SHA256={str(p):sha(p) for p in paths})
    for case in joint['cases']:
        if case.get('excluded'): continue
        backing=case['backing'];folder=ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2'
        source=json.loads((folder/'input.json').read_text());settings=json.loads((folder/'case.json').read_text())
        snapshot=json.loads((TRANSPORT/f'{backing}-source.json').read_text())
        if source['source']!=snapshot['beam']: raise ValueError('The charged and nuclear beam identities differ.')
        rates=np.array([r['neutronRateS'] for r in source['history']]);active=np.array([bool(r['beamOn']) for r in source['history']])
        reference=snapshot['result']['neutronRateS'];drift=float(np.max(np.abs(rates[active]/reference-1)))
        if drift>1e-6: raise ValueError('Frozen prompt source drift exceeds its allowance.')
        scales=np.where(active,rates/reference,0.)
        fine=[r for r in transport['runs'] if r['backing']==backing and r['rings']==4]
        power_field=envelope(fine)
        run=change_interface(source,case['contactM2KPerW'],case['conductivityFactor'])
        run['config']['initialK']=settings['coolant']['inletK']
        for row in run['history']:
            row['cellDepositedPowerW']=[0.]*len(row['cellDepositedPowerW']);row['assemblyHeatW']=0.
        levels=[]
        for primary in case['levels']:
            c=deepcopy(settings);c.update({k:primary[k] for k in ['radialCells','coolantCells','maxStepS']})
            c['coolant']['massFlowKgS']=case['massFlowKgS']
            r,z,*_=grids(run,c);power=remap(fine[0],power_field,r,z)
            response=solve(run,c,additional_power=scales[:,None,None]*power,retain_fields=False)
            times=np.array([h['timeS'] for h in response['history']])
            expected=float(np.dot(np.diff(times),scales[:-1])*power.sum())
            residual=max(abs(h['energyResidualJ']) for h in response['history'])
            difference=abs(response['history'][-1]['depositedJ']-expected)
            if max(residual,difference)>1e-8*max(1,expected): raise ValueError('Joint nuclear energy audit failed.')
            rise=[h['maximumK']-c['coolant']['inletK'] for h in response['history']]
            if times.tolist()!=primary['timesS'] or min(rise)<-1e-10: raise ValueError('Incompatible or negative increment history.')
            upper=np.asarray(primary['peakK'])+rise
            levels.append(dict(radialCells=c['radialCells'],timesS=times.tolist(),riseK=rise,
                addedPowerW=float(power.sum()),addedEnergyJ=expected,residualJ=residual,integralDifferenceJ=difference,
                combinedPeakBracketK=[max(primary['peakK']),float(upper.max())]))
            print(backing,case['name'],c['radialCells'],'increment K',max(rise),flush=True)
        refinement=float(np.max(np.abs(np.array(levels[0]['riseK'])-levels[1]['riseK'])))
        if refinement>=.005: raise ValueError('Joint nuclear refinement failed.')
        result['cases'].append(dict(backing=backing,name=case['name'],sourceDrift=drift,levels=levels,
            finalDifferenceK=refinement,primaryDifferenceK=case['finalDifferenceK']))
        path.write_text(json.dumps(result,indent=2)+'\n')
    validate_identities(result['SHA256'])
    result['complete']=True;result['numericalPassed']=True
    path.write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__': main()

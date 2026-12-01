"""Serial one-at-a-time screening with fixed depth power. Ranges are assumptions."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
import numpy as np
from thermal import solve
from stress import ThermalStress


def variants(source, case):
    yield 'baseline', copy.deepcopy(source), copy.deepcopy(case), 'Declared nominal inputs'
    changes = [
        ('beam-radius-small', 'case', ['beamProfile','radiusM'], case['beamProfile']['radiusM']*.7),
        ('beam-radius-large', 'case', ['beamProfile','radiusM'], case['beamProfile']['radiusM']*1.2),
        ('backing-k-low', 'source', ['config','backingConductivityWMK'], source['config']['backingConductivityWMK']*.5),
        ('backing-k-high', 'source', ['config','backingConductivityWMK'], source['config']['backingConductivityWMK']*2),
        ('film-k-low', 'source', ['config','filmConductivityWMK'], 1),
        ('film-k-high', 'source', ['config','filmConductivityWMK'], 10),
        ('contact-1e-5', 'source', ['config','contactResistanceM2KPerW'], 1e-5),
        ('contact-1e-4', 'source', ['config','contactResistanceM2KPerW'], 1e-4),
        ('flow-low', 'case', ['coolant','massFlowKgS'], .075),
        ('flow-high', 'case', ['coolant','massFlowKgS'], .2),
        ('film-modulus-low', 'case', ['elastic','film','youngPa'], 1e10),
        ('film-modulus-high', 'case', ['elastic','film','youngPa'], 4e10),
        ('back-clamped', 'case', ['support'], 'back-clamped'),
        ('cooling-trip-5s', 'case', ['lossOfCoolingS'], 5),
        ('cooling-trip-0s', 'case', ['lossOfCoolingS'], 0),
    ]
    for name, target, path, value in changes:
        s,c=copy.deepcopy(source),copy.deepcopy(case)
        obj=s if target=='source' else c
        for key in path[:-1]: obj=obj[key]
        obj[path[-1]]=value
        yield name,s,c,f'{target}.{".".join(path)} = {value}'


def metrics(source,case,result):
    history=result['history']
    indices=sorted({0,len(history)-1,int(np.argmax([h['maximumK'] for h in history]))})
    mechanics=ThermalStress(result['radialEdgesM'],result['depthEdgesM'],source['config']['depthCells'],case['elastic'],case['support'])
    stresses=[mechanics.solve(history[i]['temperatureK'],source['config']['initialK'])['maximumVonMisesPa'] for i in indices]
    residual=max(abs(row['energyResidualJ']) for row in history)
    if residual>1e-5*max(1,history[-1]['depositedJ']): raise ValueError('Energy ledger failed.')
    return dict(maximumK=max(h['maximumK'] for h in history),sampledMaximumVonMisesPa=max(stresses),
                stressTimesS=[history[i]['timeS'] for i in indices],maximumCoolantK=max(max(h['coolantK']) for h in history),
                energyResidualJ=residual,singlePhaseLimitExceeded=result['singlePhaseLimitExceeded'],
                interceptedFraction=result['interceptedFraction'],pressureDropPa=result['flow']['pressureDropPa'],
                pumpElectricJ=history[-1]['pumpElectricJ'])


def run(input_path,case_path,output):
    output=Path(output)
    if output.exists(): raise FileExistsError(output)
    source=json.loads(Path(input_path).read_text());case=json.loads(Path(case_path).read_text())
    if source.get('schemaVersion')!='target-engineering-input-v1': raise ValueError('Current depth source required.')
    sha=lambda path:hashlib.sha256(Path(path).read_bytes()).hexdigest()
    if source.get('caseSHA256')!=sha(case_path): raise ValueError('Source and baseline case identities differ.')
    output.mkdir(parents=True)
    records=[]
    for name,s,c,change in variants(source,case):
        result=solve(s,c)
        record=dict(id=name,change=change,**metrics(s,c,result))
        # Independent time and radial checks for every point. No fitted probabilities.
        coarser=copy.deepcopy(c);coarser['maxStepS']*=2
        coarse_time=solve(s,coarser)
        coarser=copy.deepcopy(c);coarser['radialCells']*=2
        fine_space=solve(s,coarser)
        difference=lambda other:max(abs(a['maximumK']-b['maximumK']) for a,b in zip(result['history'],other['history']))
        record.update(timeDifferenceK=difference(coarse_time),radialDifferenceK=difference(fine_space))
        record['temperatureScreenPassed']=max(record['timeDifferenceK'],record['radialDifferenceK'])<c['temperatureGateK']
        records.append(record)
        (output/(name+'.json')).write_text(json.dumps(dict(sourceConfig=s['config'],case=c,result=record),indent=2,allow_nan=False)+'\n')
        print(case['id'],name,round(record['maximumK'],4),record['temperatureScreenPassed'],flush=True)
    baseline=records[0]
    ranked=sorted([dict(id=r['id'],temperatureChangeK=r['maximumK']-baseline['maximumK'],
                        sampledStressChangePa=r['sampledMaximumVonMisesPa']-baseline['sampledMaximumVonMisesPa']) for r in records[1:]],
                  key=lambda r:abs(r['temperatureChangeK']),reverse=True)
    packet=dict(schemaVersion=1,qualified=False,backing=case['id'],records=records,temperatureRanking=ranked,
                provenance=dict(inputSHA256=sha(input_path),caseSHA256=sha(case_path),codeSHA256={p.name:sha(p) for p in sorted(Path(__file__).parent.glob('*.py'))}),
                scope='Assumed one-at-a-time ranges; fixed depth source. No probabilities, joint envelope, source feedback or device validation. Two-level differences are screening checks, not convergence orders.')
    (output/'summary.json').write_text(json.dumps(packet,indent=2,allow_nan=False)+'\n')
    return packet


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('input');p.add_argument('case');p.add_argument('output');a=p.parse_args()
    run(a.input,a.case,a.output)

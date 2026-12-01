"""Recheck retained sensitivity receipts and write compact study evidence."""
import json
from pathlib import Path
import sys
import numpy as np
from current_inventory_transport import ROOT, sha, verify


def require_sum(actual,expected):
    if not np.isclose(actual,expected,rtol=2e-15,atol=0.):
        raise ValueError('Retained sum changed beyond its round-off allowance.')


def read_checked(path):
    record=json.loads(path.read_text());verify(record['inputSHA256'])
    if record['qualified'] or record['appIntegrationAllowed']:
        raise ValueError('A conditional sensitivity cannot qualify the device or app.')
    return record


def beta_summary(record):
    cases=[]
    for case in record['cases']:
        if [r['orders'] for r in case['levels']]!=[[48,24,4],[96,48,8],[192,96,16]]:
            raise ValueError('Missing beta quadrature level.')
        difference=float(np.max(abs(np.subtract(case['levels'][-1]['profile'],case['levels'][-2]['profile']))))
        if difference>=.005 or not np.isclose(difference,case['maximumFractionRefinementDifference']):
            raise ValueError('Beta refinement fails.')
        for level in case['levels']:
            profile=np.asarray(level['profile'])
            if profile.shape!=(32,3):raise ValueError('Missing beta source regions.')
            expected={(s,e,t) for s in (707,808) for e in (1,2) for t in (10.,15.)}
            actual={(r['seed'],r['energyRefinement'],r['timeS']) for r in level['results']}
            if actual!=expected or len(level['results'])!=8:raise ValueError('Missing beta inventory controls.')
            if not np.isfinite(profile).all() or (profile<0).any() or np.max(abs(profile.sum(axis=1)-1))>1e-12:
                raise ValueError('Beta profile energy does not close.')
            for row in level['results']:
                balance=sum(row[k] for k in ('filmW','backingW','targetEscapeW'))
                if not np.isclose(balance,row['tritiumEmissionW'],rtol=1e-12,atol=1e-20):
                    raise ValueError('Beta power does not close.')
        cases.append({k:case[k] for k in ('lowEnergy','stoppingScale','materials','maximumRangeCM',
            'outerEdgeSourceFractionUpper','maximumFractionRefinementDifference')}
            | dict(results=case['levels'][-1]['results']))
    hypotheses={(r['lowEnergy'],r['stoppingScale']) for r in cases}
    if hypotheses!={(l,s) for l in ('sqrt','constant') for s in (.5,1.,2.)} or len(cases)!=6 or record['status']!='CONDITIONAL_NUMERICAL_PASS':
        raise ValueError('Missing beta hypothesis or failed numerical check.')
    return {k:record[k] for k in ('backing','endpointEV','evaluatedMeanEV','shapeMeanEV','relativeMeanDifference',
        'subKeVEnergyFraction','targetRadiusCM','stoppingSource','scope')} | dict(cases=cases)


def thermal_scaling(cases,regional_powers):
    results=[]
    for case in cases:
        if case['hypothesis']!='whole emission in footprint film':continue
        rows=regional_powers[case['backing']]
        power=float(np.max(rows,axis=0).sum())
        source_power=case['levels'][0]['powerW']
        if source_power<=0 or any(r['powerW']!=source_power for r in case['levels']):
            raise ValueError('Thermal scaling requires one positive source normalization.')
        ratio=power/source_power
        results.append(dict(backing=case['backing'],filmCapacityJm3K=case['filmCapacityJm3K'],powerW=power,
            sourceRatio=ratio,linearScalingOnly=True,differenceK=case['differenceK']*ratio,
            maximumRiseK=case['levels'][-1]['maximumRiseK']*ratio,
            scope='Same fixed thermal operator and whole-emission footprint-film shape. No new thermal solve or resolved beta depth field.'))
    return results


def audit(folder):
    folder=Path(folder).resolve();folder.mkdir(exist_ok=False)
    inputs={};isomers=[];betas=[];regional_powers={b:[] for b in ('copper','stainless316')}
    for backing in ('copper','stainless316'):
        for seed in (707,808):
            for level in (1,2):
                path=ROOT/f'output/isomer-controls-20261201/{backing}-s{seed}-e{level}/result.json'
                r=read_checked(path);inputs[str(path)]=sha(path)
                if (r['backing'],r['seed'],r['energyRefinement'])!=(backing,seed,level) or len(r['regions'])!=64:
                    raise ValueError('Wrong isomer case or incomplete regions.')
                coefficient=sum(row['missingInteractions']['firstMissingInteractionUpperPerBarn'] for row in r['regions'])
                require_sum(coefficient,r['firstMissingInteractionUpperPerBarn'])
                unresolved=sum(row['unresolvedDecayEntryUpperAtoms'] for row in r['regions'])
                for cap in r['conditionalEventCaps']:
                    expected=min(1.,unresolved+cap['totalCrossSectionCapBarn']*coefficient)
                    require_sum(expected,cap['probabilityUpper'])
                regional_powers[backing].append([row['conditionalDecayOnlyEmissionUpperW'] for row in r['regions']])
                states={}
                for row in r['regions']:
                    for n,v in row['missingInteractions']['states'].items():
                        states[n]=states.get(n,0.)+v['atomTimeUpperAtomS']
                isomers.append({k:v for k,v in r.items() if k not in ('regions','controls','inputSHA256')}
                    | dict(largestMissingAtomTimeStates=sorted(states.items(),key=lambda x:-x[1])[:12],
                        controlledParents=len(r['controls']),controlledMetastableStates=sum(len(c['states']) for c in r['controls'].values())))
        path=ROOT/f'output/tritium-beta-{backing}-v3-20261201/result.json'
        betas.append(beta_summary(read_checked(path)));inputs[str(path)]=sha(path)
    previous=ROOT/'docs/reviews/graduate-current-inventory-20261130/evidence/summary.json'
    thermal=json.loads(previous.read_text());verify(thermal['inputSHA256']);inputs[str(previous)]=sha(previous)
    scaled=thermal_scaling(thermal['thermal']['cases'],regional_powers)
    verify(inputs)
    result=dict(status='CONDITIONAL_NUMERICAL_STUDY',qualified=False,appIntegrationAllowed=False,
        isomers=isomers,betas=betas,conditionalThermalScaling=scaled,inputSHA256=inputs,auditorSHA256=sha(Path(__file__)))
    (folder/'summary.json').write_text(json.dumps(result,indent=2)+'\n')
    return result


if __name__=='__main__':audit(sys.argv[1])

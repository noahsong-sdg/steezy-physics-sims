"""Recheck retained sensitivity receipts and write compact study evidence."""
import json
from pathlib import Path
import sys
import numpy as np
import openmc.deplete
from current_inventory_transport import ROOT, sha, verify
from activation_rates import fold
from current_inventory_history import replace_initial_rates


def require_sum(actual,expected):
    if not np.isclose(actual,expected,rtol=2e-15,atol=0.):
        raise ValueError('Retained sum changed beyond its round-off allowance.')


def verify_inputs(identities,original_root=None):
    if original_root is None:
        verify(identities);return
    original_root=Path(original_root).resolve()
    for name,digest in identities.items():
        path=Path(name).resolve()
        if path.is_relative_to(original_root):
            relative=path.relative_to(original_root)
            if path.suffix=='.py' and relative.parts[0] in ('scientific','scripts'):
                path=ROOT/relative
        if sha(path)!=digest:raise ValueError(f'Changed retained input: {name}')


def read_checked(path,original_root=None):
    record=json.loads(path.read_text());verify_inputs(record['inputSHA256'],original_root)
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


def suppression_record(record,path):
    inputs=[Path(p) for p in record['inputSHA256']]
    chain_path=next(p for p in inputs if p.name.startswith('chain-') and p.suffix=='.xml')
    library_path=next(p for p in inputs if p.name=='activation-library-v3.xml')
    transport_path=next(p for p in inputs if p.name=='activation.json')
    chain=openmc.deplete.Chain.from_xml(chain_path)
    library=openmc.data.DataLibrary.from_xml(library_path)
    paths={n:e['path'] for e in library.libraries for n in e['materials']}
    transport=json.loads(transport_path.read_text())
    mappings=json.loads(chain_path.with_suffix('.json').read_text())['rawReactionMappings']
    rates=fold(chain,library,transport['spectra'][record['energyRefinement']-1],mappings)
    replace_initial_rates(transport,rates['rates'],rates['conservativeSE'])
    classes=[];indices=[]
    for region in rates['rates']:
        missing={n.name:sorted({r.type for r in n.reactions}) for n in chain.nuclides
            if n.name not in paths or {r.type for r in n.reactions}-region.get(n.name,{}).keys()}
        if missing not in classes:classes.append(missing)
        indices.append(classes.index(missing))
    path.write_text(json.dumps(dict(channelClasses=classes,regionClasses=indices,
        scope='All listed channels for each named state are suppressed. An empty list still has unknown neutron reactivity.'),indent=2)+'\n')
    return dict(path=path.name,sha256=sha(path),classes=len(classes),
        statesPerClass=[len(c) for c in classes],regionCount=len(indices))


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


def audit(folder,original_root=None):
    folder=Path(folder).resolve();folder.mkdir(exist_ok=False)
    inputs={};isomers=[];betas=[];libraries=set();regional_powers={b:[] for b in ('copper','stainless316')}
    for backing in ('copper','stainless316'):
        for seed in (707,808):
            for level in (1,2):
                path=ROOT/f'output/isomer-controls-20261201/{backing}-s{seed}-e{level}/result.json'
                r=read_checked(path,original_root);inputs[str(path)]=sha(path)
                manifest=next(Path(p) for p in r['inputSHA256'] if Path(p).name=='activation-library-v3.json')
                if manifest not in libraries:
                    files=json.loads(manifest.read_text())['files'].values()
                    verify({row['path']:row['sha256'] for row in files});libraries.add(manifest)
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
                        suppressedChannels=suppression_record(r,folder/f'{backing}-s{seed}-e{level}-suppressed.json'),
                        controlledParents=len(r['controls']),controlledMetastableStates=sum(len(c['states']) for c in r['controls'].values())))
        path=ROOT/f'output/tritium-beta-{backing}-v3-20261201/result.json'
        betas.append(beta_summary(read_checked(path,original_root)));inputs[str(path)]=sha(path)
    previous=ROOT/'docs/reviews/graduate-current-inventory-20261130/evidence/summary.json'
    thermal=json.loads(previous.read_text());verify_inputs(thermal['inputSHA256'],original_root);inputs[str(previous)]=sha(previous)
    scaled=thermal_scaling(thermal['thermal']['cases'],regional_powers)
    verify(inputs)
    result=dict(status='CONDITIONAL_NUMERICAL_STUDY',qualified=False,appIntegrationAllowed=False,
        isomers=isomers,betas=betas,conditionalThermalScaling=scaled,inputSHA256=inputs,auditorSHA256=sha(Path(__file__)),
        sourceSnapshotRoot=str(ROOT) if original_root else None,originalSourceRoot=str(original_root) if original_root else None)
    (folder/'summary.json').write_text(json.dumps(result,indent=2)+'\n')
    return result


if __name__=='__main__':audit(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else None)

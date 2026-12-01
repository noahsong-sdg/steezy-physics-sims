"""Verify the expanded eight-case activation matrix and its data identities."""
import json
from pathlib import Path
import sys
import numpy as np
from run_electron_scattering import sha


def verify_files(identities):
    for name,digest in identities.items():
        if sha(name)!=digest:raise ValueError(f'Changed retained input: {name}')


def check_case(row):
    if row['qualified'] or row['appIntegrationAllowed']:raise ValueError('Conditional cases cannot qualify the app.')
    regions=row['regions']
    if len(regions)!=64 or {r['index'] for r in regions}!=set(range(64)):
        raise ValueError('Incomplete or duplicate regions.')
    for key,region_key in (('conditionalDecayOnlyEmissionUpperW','conditionalDecayOnlyEmissionUpperW'),
        ('unresolvedDecayEntryUpperAtoms','unresolvedDecayEntryUpperAtoms')):
        expected=sum(r[region_key] for r in regions)
        if not np.isfinite(expected) or expected<0 or not np.isclose(row[key],expected,rtol=2e-15,atol=0):
            raise ValueError('Invalid regional total.')
    coefficient=sum(r['missingInteractions']['firstMissingInteractionUpperPerBarn'] for r in regions)
    if coefficient<=0 or not np.isclose(row['firstMissingInteractionUpperPerBarn'],coefficient,rtol=2e-15,atol=0):
        raise ValueError('Invalid missing-interaction coefficient.')
    unknown=row['suppressedNeutronChannels']
    if any(n in unknown for n in ('Hf182_m1','Ta182_m2','Tc100')):
        raise ValueError('Added product evaluation is still suppressed.')
    caps=row['conditionalEventCaps']
    if [r['totalCrossSectionCapBarn'] for r in caps]!=[1.,1e3,1e6]:raise ValueError('Missing cap control.')
    unresolved=row['unresolvedDecayEntryUpperAtoms']
    for cap in caps:
        if not np.isclose(cap['probabilityUpper'],min(1.,unresolved+cap['totalCrossSectionCapBarn']*coefficient),rtol=2e-15,atol=0):
            raise ValueError('Invalid conditional event bound.')
    limit=max(0.,1e-9-unresolved)/coefficient
    if not np.isclose(row['capForOneBillionthEventBarn'],limit,rtol=2e-15,atol=0):raise ValueError('Invalid cap limit.')


def audit(root,output):
    root=Path(root).resolve();output=Path(output).resolve();output.mkdir(exist_ok=False)
    library=root/'output/activation-gap-library-20261201'
    extension_path=library/'extension.json';extension=json.loads(extension_path.read_text())
    verify_files(extension['inputSHA256']);verify_files(extension['outputSHA256'])
    manifest=json.loads((library/'activation-library-v3.json').read_text())
    verify_files({r['path']:r['sha256'] for r in manifest['files'].values()})
    rows=[];regional={b:[] for b in ('copper','stainless316')};inputs={str(extension_path):sha(extension_path)}
    for backing in ('copper','stainless316'):
        for seed in (707,808):
            for level in (1,2):
                name=f'{backing}-s{seed}-e{level}'
                path=root/f'output/activation-gap-runs-20261201/{name}/result.json'
                row=json.loads(path.read_text());verify_files(row['inputSHA256']);check_case(row)
                regional[backing].append([r['conditionalDecayOnlyEmissionUpperW'] for r in row['regions']])
                if (row['backing'],row['seed'],row['energyRefinement'])!=(backing,seed,level):raise ValueError('Wrong case identity.')
                old_path=root/f'output/isomer-controls-20261201/{name}/result.json';old=json.loads(old_path.read_text())
                inputs.update({str(path):sha(path),str(old_path):sha(old_path)})
                terms={}
                for r in row['regions']:
                    for n,t in r['missingInteractions']['states'].items():terms[n]=terms.get(n,0)+t['atomTimeUpperAtomS']
                rows.append({k:row[k] for k in ('backing','seed','energyRefinement','conditionalDecayOnlyEmissionUpperW',
                    'firstMissingInteractionUpperPerBarn','capForOneBillionthEventBarn','unresolvedDecayEntryUpperAtoms','conditionalEventCaps')}
                    |dict(previousCoefficient=old['firstMissingInteractionUpperPerBarn'],
                        coefficientReduction=old['firstMissingInteractionUpperPerBarn']/row['firstMissingInteractionUpperPerBarn'],
                        leadingMissingAtomTimeTerms=sorted(terms.items(),key=lambda t:-t[1])[:12]))
    previous_path=root/'docs/reviews/graduate-isomer-electron-20261201/evidence/summary.json'
    previous=json.loads(previous_path.read_text());inputs[str(previous_path)]=sha(previous_path)
    thermal=[]
    for case in previous['conditionalThermalScaling']:
        if not case['linearScalingOnly'] or case['powerW']<=0:raise ValueError('Require a positive fixed-operator reference.')
        power=float(np.max(regional[case['backing']],axis=0).sum());ratio=power/case['powerW']
        thermal.append(dict(backing=case['backing'],filmCapacityJm3K=case['filmCapacityJm3K'],powerW=power,
            sourceRatioToPreviousIsomerStudy=ratio,maximumRiseK=case['maximumRiseK']*ratio,differenceK=case['differenceK']*ratio,
            linearScalingOnly=True,scope='Same fixed thermal operator and whole-emission footprint-film shape. No new thermal solve or scattered-electron depth replay.'))
    verify_files(inputs)
    summary=dict(qualified=False,appIntegrationAllowed=False,stateMatches=extension['stateMatches'],cases=rows,conditionalThermalScaling=thermal,inputSHA256=inputs,
        scope='Expanded product data and deliberately excessive same-isotope production. Event caps remain assumptions, not measured bounds. Prior cases are retained comparisons; their source audit is separate.')
    (output/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')


if __name__=='__main__':audit(*sys.argv[1:])

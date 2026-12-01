"""Preserve compact, independently checked current-target study receipts."""
import json
from pathlib import Path
import sys
import numpy as np
import openmc
from current_decay_photons import load_history
from current_inventory_transport import ROOT, sha, verify


def audit(output):
    output=Path(output).resolve();output.mkdir(exist_ok=False)
    transport=ROOT/'output/current-inventory-transport-20261130/audit-v2.json'
    source=json.loads(transport.read_text());verify(source['sha256'])
    if source['status']!='PASS':raise ValueError('The current-source controls fail.')
    result=dict(qualified=False,appIntegrationAllowed=False,transport=source,inventory=[],photons=[],thermal={},inputSHA256={str(transport):sha(transport),str(Path(__file__).resolve()):sha(__file__)})
    for backing in ('copper','stainless316'):
        for seed in (707,808):
            suffix='-v3' if backing=='stainless316' else ''
            path=ROOT/f'output/current-inventory-history-{backing}-s{seed}{suffix}-20261130/receipt.json'
            levels=[]
            for level in (1,2):
                receipt,row,history=load_history(path,level)
                if receipt['qualified'] or receipt['appIntegrationAllowed'] or row['branchOmissionProbabilityUpper']>1e-9:
                    raise ValueError('The inventory gate or qualification state fails.')
                if row['timeSplitMaximumEmissionErrorW']>1e-15:
                    raise ValueError('Inventory time splitting does not close.')
                if len(history['regions'])!=64 or [r['index'] for r in history['regions']]!=list(range(64)):
                    raise ValueError('Missing inventory regions.')
                for region in history['regions']:
                    volume=np.pi*(region['r1CM']**2-region['r0CM']**2)*(region['z1CM']-region['z0CM'])
                    if not np.isclose(volume,region['volumeCM3'],rtol=1e-12,atol=0):
                        raise ValueError('Changed inventory region volume.')
                levels.append({k:v for k,v in row.items() if k!='branchParents'})
            result['inventory'].append(dict(backing=backing,seed=seed,levels=levels,path=str(path),sha256=sha(path)))
            result['inputSHA256'][str(path)]=sha(path)
    photon_path=ROOT/'output/current-decay-controls-v3-20261130/campaign.json'
    photons=json.loads(photon_path.read_text());verify(photons['inputSHA256'])
    if photons['status']!='NUMERICAL_PASS_PHYSICAL_LIMIT' or len(photons['runs'])!=10:
        raise ValueError('Incomplete or failed photon controls.')
    result['photonComparisons']=photons['comparisons']
    for row in photons['runs']:
        path=Path(row['path'])
        if sha(path)!=row['sha256']:raise ValueError('Changed photon result.')
        r=json.loads(path.read_text());verify(r['inputSHA256'])
        raw=path.parent/'statepoint.40.h5'
        if sha(raw)!=r['rawSHA256']:raise ValueError('Changed photon statepoint.')
        with openmc.StatePoint(raw) as state:
            if (state.seed,state.n_particles,state.current_batch,state.n_realizations)!=(r['seed'],r['particles'],40,40):
                raise ValueError('Wrong photon history identity.')
        residual=r['emittedPhotonW']-r['depositedAssemblyW']-r['escapedW']
        if abs(residual)>5*r['balanceConservativeSEW']+1e-15:raise ValueError('Photon balance fails.')
        keep=['backing','inventorySeed','energyRefinement','timeS','particles','seed','emittedPhotonW','chargedEmissionW',
            'depositedAssemblyW','escapedW','balanceResidualW','balanceConservativeSEW','branchOmissionProbabilityUpper','rawSHA256']
        result['photons'].append(dict(**{k:r[k] for k in keep},targetDepositionW=float(np.sum(r['targetW'])),
            targetConservativeSEW=float(np.sum(r['targetConservativeSEW'])),path=str(path),sha256=sha(path)))
        result['inputSHA256'][str(path)]=sha(path)
    thermal_path=ROOT/'output/current-delay-thermal-20261130/campaign.json'
    thermal=json.loads(thermal_path.read_text());verify(thermal['inputSHA256'])
    if thermal['status']!='CONDITIONAL_NUMERICAL_PASS' or len(thermal['cases'])!=8:
        raise ValueError('Incomplete or failed conditional thermal controls.')
    result['thermal']=dict(status=thermal['status'],cases=[])
    for case in thermal['cases']:
        levels=[dict(**{k:v for k,v in r.items() if k not in ('timesS','riseK')},maximumRiseK=max(r['riseK'])) for r in case['levels']]
        difference=float(np.max(abs(np.subtract(case['levels'][-1]['riseK'],case['levels'][-2]['riseK']))))
        if difference>=.005:raise ValueError('Thermal full-history refinement fails.')
        result['thermal']['cases'].append(dict(**{k:v for k,v in case.items() if k!='levels'},levels=levels))
    result['inputSHA256'].update({str(p):sha(p) for p in (photon_path,thermal_path)})
    result['status']='CONDITIONAL_NUMERICAL_PASS_PHYSICAL_LIMIT'
    (output/'summary.json').write_text(json.dumps(result,indent=2)+'\n')
    print(result['status'])


if __name__=='__main__':audit(sys.argv[1])

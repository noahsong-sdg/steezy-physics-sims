"""Run and compare the declared current-target photon controls."""
import json
from pathlib import Path
import sys
import numpy as np
from current_decay_photons import run, ROOT, sha, verify


def compatible(left,right):
    a,b=[float(np.sum(r['targetW'])) for r in (left,right)]
    error=sum(float(np.sum(r['targetConservativeSEW'])) for r in (left,right))
    allowance=.05*max(a,b)+5*error
    return dict(differenceW=abs(a-b),allowanceW=allowance,passed=abs(a-b)<=allowance)


def main(folder):
    histories={}
    for backing in ('copper','stainless316'):
        for seed in (707,808):
            suffix='-v3' if backing=='stainless316' else ''
            path=ROOT/f'output/current-inventory-history-{backing}-s{seed}{suffix}-20261130/receipt.json'
            receipt=json.loads(path.read_text())
            if receipt.get('complete') is not True:
                raise ValueError('Complete all declared inventories before photon transport.')
            verify(receipt['inputSHA256']);histories[backing,seed]=path
    folder=Path(folder).resolve();folder.mkdir(exist_ok=False)
    identities={str(p):sha(p) for p in [Path(__file__).resolve(),Path(__file__).with_name('current_decay_photons.py').resolve(),
        ROOT/'docs/requirements/studies/S-02-CURRENT-DECAY-PHOTONS.md']}
    campaign=dict(status='RUNNING',qualified=False,appIntegrationAllowed=False,runs=[],comparisons=[],inputSHA256=identities)
    def save():
        (folder/'campaign.json').write_text(json.dumps(campaign,indent=2)+'\n')
    save()
    for backing in ('copper','stainless316'):
        values={}
        for inventory_seed,level,time_s,particles,transport_seed in [(808,2,t,p,s) for t in (10,15) for p,s in ((2500,111),(10000,222))]+[(707,1,15,10000,222)]:
            history=histories[backing,inventory_seed]
            name=f'{backing}-s{inventory_seed}-e{level}-t{time_s}-p{particles}'
            path=folder/name
            run(history,level,time_s,particles,transport_seed,path)
            result=json.loads((path/'result.json').read_text());verify(result['inputSHA256'])
            values[inventory_seed,level,time_s,particles]=result
            campaign['runs'].append(dict(backing=backing,inventorySeed=inventory_seed,level=level,timeS=time_s,particles=particles,
                path=str(path/'result.json'),sha256=sha(path/'result.json')));save()
            print(name,'COMPLETE',flush=True)
        for time_s in (10,15):
            campaign['comparisons'].append(dict(backing=backing,kind='photon refinement',timeS=time_s,
                **compatible(values[808,2,time_s,2500],values[808,2,time_s,10000])))
        campaign['comparisons'].append(dict(backing=backing,kind='neutron seed and energy-grid control',timeS=15,
            **compatible(values[808,2,15,10000],values[707,1,15,10000])))
        save()
    verify(identities)
    campaign['status']='NUMERICAL_PASS_PHYSICAL_LIMIT' if all(c['passed'] for c in campaign['comparisons']) else 'NUMERICAL_LIMIT'
    save()


if __name__=='__main__':main(sys.argv[1])

"""Bound changes from a uniform-film source using retained tritium inventories."""
import gzip
import json
from pathlib import Path
import sys
import numpy as np
from audit_activation_gap import verify_files
from run_electron_scattering import sha


def source_distance(activity,volumes,film):
    activity=np.asarray(activity,dtype=float);volumes=np.asarray(volumes,dtype=float);film=np.asarray(film,dtype=bool)
    if activity.shape!=volumes.shape or film.shape!=volumes.shape or not np.isfinite(activity).all() or not np.isfinite(volumes).all():
        raise ValueError('Invalid source arrays.')
    if (activity<0).any() or (volumes<=0).any() or activity.sum()<=0 or not film.any():raise ValueError('Invalid source normalization.')
    actual=activity/activity.sum();uniform=np.where(film,volumes,0.);uniform/=uniform.sum()
    return dict(totalVariation=float(abs(actual-uniform).sum()/2),backingSourceFraction=float(actual[~film].sum()))


def audit(root,output):
    root=Path(root).resolve();output=Path(output).resolve();output.mkdir(exist_ok=False);cases=[];inputs={str(Path(__file__).resolve()):sha(__file__)}
    for backing in ('copper','stainless316'):
        for seed in (707,808):
            suffix='-v3' if backing=='stainless316' else ''
            path=root/f'output/current-inventory-history-{backing}-s{seed}{suffix}-20261130/receipt.json'
            receipt=json.loads(path.read_text());inputs[str(path)]=sha(path)
            if receipt['qualified'] or receipt['appIntegrationAllowed'] or not receipt['complete']:raise ValueError('Invalid inventory status.')
            for level in receipt['levels']:
                history_path=Path(level['path']);verify_files({str(history_path):level['sha256']});inputs[str(history_path)]=level['sha256']
                regions=json.loads(gzip.decompress(history_path.read_bytes()))['regions']
                if len(regions)!=64 or {r['index'] for r in regions}!=set(range(64)):raise ValueError('Incomplete source geometry.')
                film=[r['z1CM']<=1.000000001e-4 for r in regions]
                for time in (10.,15.):
                    activity=[next(s for s in r['samples'] if s['timeS']==time)['activityBq'].get('H3',0.) for r in regions]
                    distance=source_distance(activity,[r['volumeCM3'] for r in regions],film)
                    cases.append(dict(backing=backing,seed=seed,energyRefinement=level['energyRefinement'],timeS=time,**distance))
    verify_files(inputs)
    summary=dict(qualified=False,appIntegrationAllowed=False,cases=cases,inputSHA256=inputs,
        maximumTotalVariation=max(r['totalVariation'] for r in cases),
        scope='For a common energy spectrum and isotropic directions, each normalized deposition fraction changes by at most total variation. This bound covers retained region weights, not unresolved variation within a region or errors in the inventory physics.')
    (output/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')


if __name__=='__main__':audit(*sys.argv[1:])

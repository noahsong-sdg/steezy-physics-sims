"""Audit isotope normalization, spectrum integrals, and proposal compatibility."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import numpy as np
import openmc
from current_inventory_transport import ROOT, PARENT, EDGES, sha, verify
from audit_stratified_activation import source_check
from audit_current_activation_spectra import comparison
from audit_activation_response_confirmation import verify_statepoint_identity


def audit(folder):
    folder=Path(folder).resolve();campaign=json.loads((folder/'campaign.json').read_text())
    if not campaign['complete']:
        raise ValueError('Require completed transport.')
    verify(campaign['dependencies']);checks=[];records={};paths=[Path(__file__),folder/'campaign.json']
    expected={(b,s) for b in ('copper','stainless316') for s in ((909,) if campaign['pilot'] else (707,808))}
    if len(campaign['runs'])!=len(expected) or {(r['backing'],r['seed']) for r in campaign['runs']}!=expected:
        raise ValueError('Missing declared proposal cases.')
    for row in campaign['runs']:
        path=Path(row['path']);result_path=Path(row['result']);paths += [path,result_path,Path(row['exitReceipt'])]
        if sha(path)!=row['sha256'] or sha(result_path)!=row['resultSHA256']:
            raise ValueError('Changed inventory transport result.')
        a=json.loads(path.read_text());r=json.loads(result_path.read_text());verify(a['inputSHA256']);verify(r['inputs']);verify(r['dependencies'])
        if sha(path.parent/f"statepoint.{r['batches']}.h5")!=r['rawSHA256']:
            raise ValueError('Changed native statepoint.')
        with openmc.StatePoint(path.parent/f"statepoint.{r['batches']}.h5") as state:
            verify_statepoint_identity(state,r)
        volumes=np.pi*np.diff(np.asarray(a['rCM'])**2)[:,None]*np.diff(a['zCM'])[None,:]
        if not np.allclose(volumes.ravel(),a['volumesCM3'],rtol=1e-12,atol=0):
            raise ValueError('The inventory volumes do not match the cylindrical mesh.')
        if (a['backing'],a['seed'])!=(row['backing'],row['seed']) or (r['backing'],r['seed'])!=(row['backing'],row['seed']):
            raise ValueError('The case identity differs from its campaign.')
        exit_record=json.loads(Path(row['exitReceipt']).read_text());memory=exit_record['sampledMemory']
        if exit_record['exitCode'] or not memory or max(m['rssKiB'] for m in memory)>=1.2*1024**2:
            raise ValueError('The native exit or sampled-memory gate fails.')
        parent=PARENT/f"{row['backing']}-r4-z16-s101"
        if any(sha(path.parent/f'{n}.xml')!=sha(parent/f'{n}.xml') for n in ('geometry','materials')):
            raise ValueError('Changed physical geometry or materials.')
        settings=openmc.Settings.from_xml(path.parent/'settings.xml');original=openmc.Settings.from_xml(parent/'settings.xml')
        moments=source_check(deepcopy(settings),original,EDGES)
        direct=np.asarray(r['direct']).reshape(64,4);summed=np.zeros((64,2))
        for item in a['isotopeReactions']:
            for j,mt in enumerate((102,16)):
                if mt in item['mts']:
                    summed[:,j]+=np.asarray(item['perAtomS'])[:,item['mts'].index(mt)]*item['densityAtomPerBarnCM']*1e24
        delta=np.max(abs(summed-direct[:,2:])/np.maximum(direct[:,2:],1e-300))
        spectral=max(np.max(abs(np.asarray(s['flux']).sum(axis=1)-direct[:,0])/np.maximum(direct[:,0],1e-300)) for s in a['spectra'])
        if delta>1e-12 or spectral>1e-12:
            raise ValueError('Isotope or energy integral does not close.')
        checks.append(dict(backing=row['backing'],seed=row['seed'],isotopeRelativeClosure=float(delta),spectrumRelativeClosure=float(spectral),
            moments=moments,precisionPassed=r['precisionPassed'],responsePassed=r['responsePassed'],
            fluxRelativeSE=r['maximumFluxRelativeSE'],reactionRelativeSE=r['maximumReactionRelativeSE']))
        records[row['backing'],row['seed']]=r
    comparisons=[]
    if not campaign['pilot']:
        old=ROOT/'output/graduate-activation-response-fresh-20261130/campaign.json';previous=json.loads(old.read_text());paths.append(old)
        for backing in ('copper','stainless316'):
            a,b=[records[backing,s] for s in (707,808)]
            comparisons.append(dict(backing=backing,kind='new independent seeds',**comparison(a['direct'],a['directSE'],b['direct'],b['directSE'],True)))
            for seed in (707,808):
                new=records[backing,seed]
                for oldrow in previous['runs']:
                    if (oldrow['backing'],oldrow['depth'],oldrow['mode'])!=(backing,16,'windows'):continue
                    oldpath=Path(oldrow['path']);paths.append(oldpath)
                    if sha(oldpath)!=oldrow['sha256']:raise ValueError('Changed reference proposal.')
                    prior=json.loads(oldpath.read_text())
                    comparisons.append(dict(backing=backing,seed=seed,referenceSeed=prior['seed'],kind='independent proposal',
                        **comparison(new['direct'],new['directSE'],prior['direct'],prior['directSE'],True)))
    passed=all(c['passed'] for c in comparisons) and (campaign['pilot'] or all(c['precisionPassed'] and c['responsePassed'] for c in checks))
    return dict(status='PASS' if passed else 'NUMERICAL_LIMIT',qualified=False,appIntegrationAllowed=False,runs=checks,comparisons=comparisons,
        sha256={str(p.resolve()):sha(p) for p in paths})


if __name__=='__main__':
    folder=Path(sys.argv[1]);result=audit(folder)
    with (folder/'audit.json').open('x') as f:json.dump(result,f,indent=2);f.write('\n')
    print(result['status'])

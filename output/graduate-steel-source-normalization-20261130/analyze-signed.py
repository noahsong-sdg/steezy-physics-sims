from pathlib import Path
import hashlib,json,sys
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_source_normalization import norm_records
from steel_forward_response import refinement_checks
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
r=json.loads((out/'campaign.json').read_text());assert r['status']=='failed' and r['nativeExitCode']==0
for path,digest in r['inputSHA256'].items():assert sha(Path(path))==digest,path
assert sha(out/'forward/native.log')==r['logSHA256']
diagnostics=norm_records((out/'forward/native.log').read_text())
previous=root/'output/graduate-steel-iteration-blocks-20261130'
sums=[];counts=[];identities={}
for batch in range(11,81):
 path=out/'forward'/f'statepoint.{batch}.h5';identities[str(path)]=sha(path)
 with openmc.StatePoint(path) as state:
  assert state.current_batch==batch
  t=state.get_tally(name='deep_group_flux');sums.append(t.sum.reshape(5,70));counts.append(t.num_realizations)
 if batch in [20,40,60,80]:
  with openmc.StatePoint(previous/'forward'/f'statepoint.{batch}.h5') as old:
   np.testing.assert_array_equal(sums[-1],old.get_tally(name='deep_group_flux').sum.reshape(5,70))
assert counts==list(range(1,71))
sums=np.array(sums);increments=np.diff(sums,axis=0,prepend=np.zeros_like(sums[:1]))
assert np.all(np.isfinite(increments))
np.testing.assert_allclose(np.cumsum(increments,axis=0),sums,rtol=1e-14,atol=0)
factors=np.array([x['factor'] for x in diagnostics]);raw=increments/factors[:,None,None]
np.testing.assert_allclose(raw*factors[:,None,None],increments,rtol=1e-14,atol=0)
old=json.loads((previous/'campaign.json').read_text());responses=np.array(old['groupAverageResponses'])
rates=increments@responses.T;raw_rates=raw@responses.T
negative=[dict(batch=int(i)+11,cell=old['cellOrder'][int(c)],energyGroup=int(g),
               energyBoundsEv=old['groupEdgesEv'][int(g):int(g)+2],score=float(increments[i,c,g]),
               cumulativeSum=float(sums[i,c,g])) for i,c,g in np.argwhere(increments<0)]
products=[x['factor']*x['volume'] for x in diagnostics]
result=dict(status='diagnostic-only',evidenceChecksPassed=True,originalNonnegativeScreenPassed=not bool(negative),
 qualified=False,appIntegrationAllowed=False,exactRetainedTallySums=True,
 diagnostics=diagnostics,negativeIncrements=negative,normalizationRange=[float(factors.min()),float(factors.max())],
 sourceVolumeRange=[min(x['volume'] for x in diagnostics),max(x['volume'] for x in diagnostics)],normalizationVolumeProductRange=[min(products),max(products)],
 normalizedFinalBlocks=refinement_checks(rates[30:50].mean(axis=0),rates[50:70].mean(axis=0)),
 directlyUnscaledSignedFinalBlocks=refinement_checks(raw_rates[30:50].mean(axis=0),raw_rates[50:70].mean(axis=0)),
 perIterationResponses=rates.tolist(),directlyUnscaledSignedResponses=raw_rates.tolist(),statepointSHA256=identities,
 inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',previous/'campaign.json',out/'instrumentation.patch']})
(out/'signed-diagnostic.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k not in ['diagnostics','perIterationResponses','directlyUnscaledSignedResponses','statepointSHA256','inputSHA256']}))

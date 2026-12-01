from pathlib import Path
import hashlib,json,sys
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_iteration_blocks import block_means
from steel_forward_response import normalized_sources,refinement_checks
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
r=json.loads((out/'campaign.json').read_text());assert r['status']=='complete' and r['nativeExitCode']==0
update=json.loads((out/'source-update.json').read_text())
for path,digest in r['inputSHA256'].items():
 checked=root/update['snapshot'] if path==str(root/update['executedSource']) else Path(path)
 assert sha(checked)==digest,path
assert sha(out/'forward/native.log')==r['logSHA256']
sums=[];counts=[]
for path,digest in r['statepointSHA256'].items():
 assert sha(Path(path))==digest,path
 with openmc.StatePoint(path) as state:
  t=state.get_tally(name='deep_group_flux');sums.append(t.sum.reshape(5,70));counts.append(t.num_realizations)
np.testing.assert_array_equal(sums,r['cumulativeSums']);assert counts==[10,30,50,70]
blocks,lengths=block_means(sums,counts)
np.testing.assert_array_equal(blocks,r['blockFlux']);np.testing.assert_array_equal(lengths,r['blockLengths'])
np.testing.assert_allclose(np.cumsum(blocks*lengths[:,None,None],axis=0),sums,rtol=1e-14,atol=0)
rates=[normalized_sources(b,r['groupAverageResponses'])[1] for b in blocks]
np.testing.assert_array_equal(rates,r['blockResponses'])
assert refinement_checks(rates[-2],rates[-1])==r['lastBlockRefinement']
baseline=root/'output/graduate-steel-forward-response-20261130/forward-10000-20/statepoint.20.h5'
with openmc.StatePoint(baseline) as state:
 t=state.get_tally(name='deep_group_flux')
 np.testing.assert_array_equal(sums[0],t.sum.reshape(5,70))
result=dict(status='passed',prefixSumsExact=True,lastBlockScreenPassed=r['lastBlockRefinement']['passed'],
 qualified=False,appIntegrationAllowed=False,maximumResponseChange=r['lastBlockRefinement']['maximumRelativeDifference'],
 inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',out/'source-update.json',root/'scientific/reactor-engineering/steel_iteration_blocks.py',baseline]})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))

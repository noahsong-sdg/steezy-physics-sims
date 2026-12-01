from pathlib import Path
import hashlib,json,sys
import numpy as np
import openmc
from lxml import etree
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_forward_response import refinement_checks
from steel_iteration_blocks import block_means
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
r=json.loads((out/'campaign.json').read_text());assert r['status']=='complete' and r['nativeExitCode']==0
for path,digest in r['inputSHA256'].items():assert sha(Path(path))==digest,path
assert sha(out/'naive/native.log')==r['logSHA256']
previous=root/'output/graduate-steel-source-normalization-20261130'
for name in ['geometry.xml','materials.xml','tallies.xml']:assert sha(out/'naive'/name)==sha(previous/'forward'/name)
def strip_estimator(path):
 tree=etree.parse(path,etree.XMLParser(remove_blank_text=True))
 for e in tree.findall('random_ray/volume_estimator'):e.getparent().remove(e)
 return etree.tostring(tree,method='c14n')
assert strip_estimator(out/'naive/settings.xml')==strip_estimator(previous/'forward/settings.xml')
settings=openmc.Settings.from_xml(out/'naive/settings.xml');assert settings.random_ray['volume_estimator']=='naive'
base_settings=openmc.Settings.from_xml(previous/'forward/settings.xml');assert base_settings.random_ray.get('volume_estimator','hybrid')=='hybrid'
responses=json.loads((root/'output/graduate-steel-iteration-blocks-20261130/campaign.json').read_text())
reference=json.loads((previous/'signed-diagnostic.json').read_text())
sums=[];counts=[]
for batch in range(11,81):
 path=out/'naive'/f'statepoint.{batch}.h5';assert sha(path)==r['statepointSHA256'][str(path)]
 with openmc.StatePoint(path, autolink=False) as state:
  assert state.current_batch==batch
  t=state.get_tally(name='deep_group_flux')
  assert list(t.find_filter(openmc.CellFilter).bins)==responses['cellOrder']
  sums.append(t.sum.reshape(5,70));counts.append(t.num_realizations)
assert counts==list(range(1,71))
sums=np.array(sums);increments=np.diff(sums,axis=0,prepend=np.zeros_like(sums[:1]))
assert np.all(np.isfinite(increments))
np.testing.assert_allclose(np.cumsum(increments,axis=0),sums,rtol=1e-14,atol=0)
negatives=[dict(batch=int(i)+11,cell=responses['cellOrder'][int(c)],energyGroup=int(g),score=float(increments[i,c,g])) for i,c,g in np.argwhere(increments<0)]
assert negatives==r['negativeIncrements'];assert r['nonnegativeScreenPassed']==(not bool(negatives))
if r['nonnegativeScreenPassed']:
 verified,lengths=block_means(sums,counts)
 np.testing.assert_array_equal(verified,increments);np.testing.assert_array_equal(lengths,np.ones(70,dtype=int))
rates=increments@np.array(responses['groupAverageResponses']).T
np.testing.assert_array_equal(rates,r['perIterationResponses'])
assert refinement_checks(rates[30:50].mean(axis=0),rates[50:70].mean(axis=0))==r['finalBlockRefinement']
assert reference['negativeIncrements']==r['hybridNegativeIncrements']
assert reference['normalizedFinalBlocks']==r['hybridFinalBlockRefinement']
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,onlyEstimatorChanged=True,
 naiveNegativeCount=len(negatives),hybridNegativeCount=len(reference['negativeIncrements']),
 naiveIterationScreenPassed=r['finalBlockRefinement']['passed'],
 inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',previous/'signed-diagnostic.json',root/'output/graduate-steel-iteration-blocks-20261130/campaign.json']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))

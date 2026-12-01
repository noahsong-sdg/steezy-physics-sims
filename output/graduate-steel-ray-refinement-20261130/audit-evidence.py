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
r=json.loads((out/'campaign.json').read_text());assert r['status']=='complete'
for path,digest in r['inputSHA256'].items():assert sha(Path(path))==digest,path
previous=root/'output/graduate-steel-volume-estimators-20261130/naive'
response_path=root/'output/graduate-steel-iteration-blocks-20261130/campaign.json';response=json.loads(response_path.read_text())
edges=np.array(response['groupEdgesEv']);matrix=np.array(response['groupAverageResponses'])
pilot_path=root/'output/graduate-steel-full-energy-20261129/pilot.json';pilot=json.loads(pilot_path.read_text())
xs=root/'output/graduate-steel-mgxs-generation-20261130/candidate-mgxs.h5'
generation_path=root/'output/graduate-steel-mgxs-generation-20261130/audit.json'
generation=json.loads(generation_path.read_text());assert generation['status']=='passed'
assert sha(xs)==generation['inputSHA256'][str(xs)]
from steel_multigroup_balance import require_balanced_library
require_balanced_library(xs)
def strip_run_controls(path):
 tree=etree.parse(path,etree.XMLParser(remove_blank_text=True))
 for tag in ['particles','batches','inactive','seed','state_point']:
  for e in tree.findall(tag):e.getparent().remove(e)
 return etree.tostring(tree,method='c14n')
assert [row['seed'] for row in r['runs']]==[2601,2602]
for row in r['runs']:
 assert row['status']=='complete' and row['nativeExitCode']==0
 run=out/f"seed-{row['seed']}";assert sha(run/'native.log')==row['logSHA256']
 for name,digest in row['xmlSHA256'].items():assert sha(run/name)==digest,name
 for name in ['geometry.xml','tallies.xml']:assert sha(run/name)==sha(previous/name),name
 material_tree=etree.parse(run/'materials.xml',etree.XMLParser(remove_blank_text=True))
 assert material_tree.findtext('cross_sections')==str(xs)
 material_tree.find('cross_sections').text=str(etree.parse(previous/'materials.xml').findtext('cross_sections'))
 expected_tree=etree.parse(previous/'materials.xml',etree.XMLParser(remove_blank_text=True))
 assert etree.tostring(material_tree,method='c14n')==etree.tostring(expected_tree,method='c14n')
 assert strip_run_controls(run/'settings.xml')==strip_run_controls(previous/'settings.xml')
 s=openmc.Settings.from_xml(run/'settings.xml')
 assert (s.particles,s.batches,s.inactive,s.seed)==(20000,400,100,row['seed'])
 assert s.random_ray['volume_estimator']=='naive' and not s.random_ray['adjoint']
 assert s.random_ray.get('sample_method','prng')=='prng'
 assert 'Sample Method                     = PRNG' in (run/'native.log').read_text()
 sums=[];counts=[]
 for batch in range(101,401):
  path=run/f'statepoint.{batch}.h5';assert sha(path)==row['statepointSHA256'][str(path)]
  with openmc.StatePoint(path,autolink=False) as state:
   assert state.current_batch==batch
   t=state.get_tally(name='deep_group_flux');assert list(t.find_filter(openmc.CellFilter).bins)==r['cellOrder']
   np.testing.assert_array_equal(t.find_filter(openmc.EnergyFilter).bins,np.column_stack((edges[:-1],edges[1:])))
   sums.append(t.sum.reshape(5,70));counts.append(t.num_realizations)
 assert counts==list(range(1,301))
 sums=np.array(sums);increments=np.diff(sums,axis=0,prepend=np.zeros_like(sums[:1]));assert np.all(np.isfinite(increments))
 np.testing.assert_allclose(np.cumsum(increments,axis=0),sums,rtol=1e-14,atol=0)
 negatives=[dict(batch=int(i)+101,cell=r['cellOrder'][int(c)],energyGroup=int(g),score=float(increments[i,c,g])) for i,c,g in np.argwhere(increments<0)]
 assert negatives==row['negativeIncrements'];assert row['nonnegativeScreenPassed']==(not bool(negatives))
 if not negatives:
  verified,lengths=block_means(sums,counts);np.testing.assert_array_equal(verified,increments)
 rates=increments@matrix.T;blocks=np.array([rates[i:i+100].mean(axis=0) for i in [0,100,200]])
 np.testing.assert_array_equal(blocks,row['blockResponses'])
 independent=np.array([sums[99],sums[199]-sums[99],sums[299]-sums[199]])/100@matrix.T
 np.testing.assert_allclose(independent,blocks,rtol=1e-12,atol=1e-24)
 assert row['lastBlockRefinement']==refinement_checks(blocks[1],blocks[2])
assert r['seedAgreement']==refinement_checks(r['runs'][0]['blockResponses'][-1],r['runs'][1]['blockResponses'][-1])
assert r['combinedScreenPassed']==(all(row['nonnegativeScreenPassed'] and row['lastBlockRefinement']['passed'] for row in r['runs']) and r['seedAgreement']['passed'])
control_path=root/'output/graduate-steel-candidate-forward-20261130/campaign.json'
control=json.loads(control_path.read_text());assert control['status']=='complete'
comparison=[]
for candidate,original in zip(r['runs'],control['runs']):
 assert candidate['seed']==original['seed']
 candidate_dir=out/f"seed-{candidate['seed']}"
 control_dir=control_path.parent/f"seed-{original['seed']}"
 for name,digest in original['xmlSHA256'].items():assert sha(control_dir/name)==digest
 for name in ['geometry.xml','materials.xml','tallies.xml']:assert sha(candidate_dir/name)==sha(control_dir/name)
 def without_particles(path):
  tree=etree.parse(path,etree.XMLParser(remove_blank_text=True))
  node=tree.find('particles');assert node is not None
  node.getparent().remove(node)
  return etree.tostring(tree,method='c14n')
 assert without_particles(candidate_dir/'settings.xml')==without_particles(control_dir/'settings.xml')
 assert control['rays']==5000 and r['rays']==20000
 current=np.array(candidate['blockResponses'][-1]);previous_response=np.array(original['blockResponses'][-1])
 change=(current-previous_response)/previous_response
 assert np.all(np.isfinite(change))
 comparison.append(dict(seed=candidate['seed'],signedFinalResponseChange=change.tolist(),maximumAbsoluteFinalResponseChange=float(np.abs(change).max()),candidateBlockRefinement=candidate['lastBlockRefinement'],originalBlockRefinement=original['lastBlockRefinement'],candidateWallTimeS=candidate['wallTimeS'],originalWallTimeS=original['wallTimeS'],candidateMemoryBytes=candidate['maximumResidentSetBytes'],originalMemoryBytes=original['maximumResidentSetBytes']))
(out/'comparison.json').write_text(json.dumps(dict(runs=comparison,candidateSeedAgreement=r['seedAgreement'],originalSeedAgreement=control['seedAgreement'],samplingComparisonDoesNotQualifyPhysicalModel=True),indent=2)+'\n')
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,combinedScreenPassed=r['combinedScreenPassed'],
 inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',pilot_path,xs,generation_path,control_path,out/'comparison.json']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))

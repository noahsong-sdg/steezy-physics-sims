from pathlib import Path
import hashlib,json,os,re,shutil,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_forward_response import refinement_checks
from steel_multigroup_balance import require_balanced_library
from lxml import etree
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
previous=root/'output/graduate-steel-volume-estimators-20261130/naive'
response_path=root/'output/graduate-steel-iteration-blocks-20261130/campaign.json'
response_record=json.loads(response_path.read_text());matrix=np.array(response_record['groupAverageResponses'])
binary=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
assert not (out/'campaign.json').exists(),'Retained campaign already exists.'
candidate=root/'output/graduate-steel-mgxs-generation-20261130/candidate-mgxs.h5'
generation_audit=root/'output/graduate-steel-mgxs-generation-20261130/audit.json'
assert sha(candidate)==json.loads(generation_audit.read_text())['inputSHA256'][str(candidate)]
require_balanced_library(candidate)
inputs=[candidate,generation_audit,root/'scientific/reactor-engineering/steel_multigroup_balance.py',root/'output/graduate-steel-long-forward-20261130/campaign.json',Path(__file__),binary,response_path,root/'docs/requirements/studies/S-02-RAY-REFINEMENT.md',root/'output/graduate-steel-candidate-forward-20261130/campaign.json',root/'output/graduate-steel-flux-origin-20261130/evidence-audit.json',root/'scientific/reactor-engineering/steel_forward_response.py']
r=dict(status='started',qualified=False,appIntegrationAllowed=False,rays=20000,batches=400,inactive=100,
 cellOrder=response_record['cellOrder'],foilOrder=response_record['foilOrder'],runs=[],inputSHA256={str(p):sha(p) for p in inputs})
def save():(out/'campaign.json').write_text(json.dumps(r,indent=2)+'\n')
save();env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
try:
 for seed in [2601,2602]:
  run=out/f'seed-{seed}';run.mkdir()
  for name in ['geometry.xml','materials.xml','tallies.xml']:shutil.copy2(previous/name,run/name)
  material_tree=etree.parse(run/'materials.xml')
  material_tree.find('cross_sections').text=str(candidate)
  material_tree.write(run/'materials.xml',xml_declaration=True,encoding='utf-8')
  settings=openmc.Settings.from_xml(previous/'settings.xml')
  settings.particles=20000;settings.batches=400;settings.inactive=100;settings.seed=seed
  settings.statepoint={'batches':list(range(101,401))};settings.export_to_xml(run/'settings.xml')
  row=dict(seed=seed,status='started',xmlSHA256={p.name:sha(p) for p in run.glob('*.xml')});r['runs'].append(row);save()
  start=time.monotonic()
  with (run/'native.log').open('x') as log:
   result=subprocess.run(['/usr/bin/time','-l',str(binary)],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT)
  text=(run/'native.log').read_text();row.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'),maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',text).group(1)))
  save();assert result.returncode==0
  sums=[];counts=[];identities={}
  for batch in range(101,401):
   path=run/f'statepoint.{batch}.h5';identities[str(path)]=sha(path)
   with openmc.StatePoint(path,autolink=False) as state:
    assert state.current_batch==batch
    t=state.get_tally(name='deep_group_flux');assert list(t.find_filter(openmc.CellFilter).bins)==r['cellOrder']
    sums.append(t.sum.reshape(5,70));counts.append(t.num_realizations)
  assert counts==list(range(1,301))
  sums=np.array(sums);increments=np.diff(sums,axis=0,prepend=np.zeros_like(sums[:1]));assert np.all(np.isfinite(increments))
  np.testing.assert_allclose(np.cumsum(increments,axis=0),sums,rtol=1e-14,atol=0)
  negatives=[dict(batch=int(i)+101,cell=r['cellOrder'][int(c)],energyGroup=int(g),score=float(increments[i,c,g])) for i,c,g in np.argwhere(increments<0)]
  rates=increments@matrix.T;blocks=np.array([rates[i:i+100].mean(axis=0) for i in [0,100,200]])
  row.update(status='complete',statepointSHA256=identities,negativeIncrements=negatives,nonnegativeScreenPassed=not bool(negatives),blockResponses=blocks.tolist(),lastBlockRefinement=refinement_checks(blocks[1],blocks[2]))
  save()
 r['seedAgreement']=refinement_checks(r['runs'][0]['blockResponses'][-1],r['runs'][1]['blockResponses'][-1])
 r['combinedScreenPassed']=all(row['nonnegativeScreenPassed'] and row['lastBlockRefinement']['passed'] for row in r['runs']) and r['seedAgreement']['passed']
 r['status']='complete';save();print(json.dumps({k:r[k] for k in ['status','combinedScreenPassed','seedAgreement']}))
except Exception as error:
 r.update(status='failed',error=str(error));save();raise

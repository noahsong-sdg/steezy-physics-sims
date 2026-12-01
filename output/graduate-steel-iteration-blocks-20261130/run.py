from pathlib import Path
import hashlib,json,os,re,shutil,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_iteration_blocks import block_means
from steel_forward_response import normalized_sources,refinement_checks
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
previous=root/'output/graduate-steel-forward-response-20261130'
old=json.loads((previous/'campaign.json').read_text())
source=previous/'forward-10000-20';run=out/'forward';run.mkdir()
for name in ['geometry.xml','materials.xml','tallies.xml']:shutil.copy2(source/name,run/name)
settings=openmc.Settings.from_xml(source/'settings.xml')
settings.batches=80;settings.inactive=10;settings.statepoint={'batches':[20,40,60,80]}
settings.export_to_xml(run/'settings.xml')
binary=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
record=dict(status='prepared',qualified=False,appIntegrationAllowed=False,rays=10000,batches=80,inactive=10,seed=2601,
 foilOrder=old['foilOrder'],cellOrder=old['cellOrder'],groupEdgesEv=old['groupEdgesEv'],groupAverageResponses=old['groupAverageResponses'])
inputs=[Path(__file__),previous/'campaign.json',binary,root/'scientific/reactor-engineering/steel_iteration_blocks.py',*run.glob('*.xml')]
record['inputSHA256']={str(p):sha(p) for p in inputs}
def save():(out/'campaign.json').write_text(json.dumps(record,indent=2)+'\n')
save();env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
start=time.monotonic()
try:
 with (run/'native.log').open('x') as log:
  result=subprocess.run(['/usr/bin/time','-l',str(binary)],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=120)
 text=(run/'native.log').read_text()
 record.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'),
 maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',text).group(1)))
 save();assert result.returncode==0
 sums=[];counts=[];identities={}
 for batch in [20,40,60,80]:
  path=run/f'statepoint.{batch}.h5';identities[str(path)]=sha(path)
  with openmc.StatePoint(path) as state:
   assert state.current_batch==batch
   tally=state.get_tally(name='deep_group_flux')
   assert list(tally.find_filter(openmc.CellFilter).bins)==record['cellOrder']
   sums.append(tally.sum.reshape(5,70));counts.append(tally.num_realizations)
 assert counts==[10,30,50,70]
 blocks,lengths=block_means(sums,counts)
 np.testing.assert_allclose(np.cumsum(blocks*lengths[:,None,None],axis=0),sums,rtol=1e-14,atol=0)
 rates=[]
 for block in blocks:
  _,response=normalized_sources(block,record['groupAverageResponses']);rates.append(response)
 record.update(status='complete',cumulativeSums=np.asarray(sums).tolist(),realizations=counts,
 blockLengths=lengths.tolist(),blockFlux=blocks.tolist(),blockResponses=np.asarray(rates).tolist(),
 statepointSHA256=identities,lastBlockRefinement=refinement_checks(rates[-2],rates[-1]))
 save();print(json.dumps(record['lastBlockRefinement']))
except Exception as error:
 record.update(status='failed',error=str(error));save();raise

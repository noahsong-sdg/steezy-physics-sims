from pathlib import Path
import hashlib,json,os,re,shutil,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_forward_response import refinement_checks
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
previous=root/'output/graduate-steel-source-normalization-20261130'
reference=json.loads((previous/'signed-diagnostic.json').read_text())
responses=json.loads((root/'output/graduate-steel-iteration-blocks-20261130/campaign.json').read_text())
run=out/'naive';run.mkdir()
for name in ['geometry.xml','materials.xml','tallies.xml']:shutil.copy2(previous/'forward'/name,run/name)
s=openmc.Settings.from_xml(previous/'forward/settings.xml');s.random_ray['volume_estimator']='naive';s.export_to_xml(run/'settings.xml')
binary=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
inputs=[Path(__file__),binary,previous/'signed-diagnostic.json',root/'docs/requirements/studies/S-02-VOLUME-ESTIMATORS.md',*run.glob('*.xml')]
r=dict(status='prepared',qualified=False,appIntegrationAllowed=False,estimator='naive',inputSHA256={str(p):sha(p) for p in inputs})
def save():(out/'campaign.json').write_text(json.dumps(r,indent=2)+'\n')
save();start=time.monotonic();env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
try:
 with (run/'native.log').open('x') as log:
  result=subprocess.run(['/usr/bin/time','-l',str(binary)],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=120)
 text=(run/'native.log').read_text();r.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'),maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',text).group(1)))
 save();assert result.returncode==0
 sums=[];counts=[];identities={}
 for batch in range(11,81):
  path=run/f'statepoint.{batch}.h5';identities[str(path)]=sha(path)
  with openmc.StatePoint(path) as state:
   assert state.current_batch==batch
   t=state.get_tally(name='deep_group_flux');sums.append(t.sum.reshape(5,70));counts.append(t.num_realizations)
 assert counts==list(range(1,71))
 sums=np.array(sums);assert np.all(np.isfinite(sums))
 increments=np.diff(sums,axis=0,prepend=np.zeros_like(sums[:1]))
 np.testing.assert_allclose(np.cumsum(increments,axis=0),sums,rtol=1e-14,atol=0)
 rates=increments@np.array(responses['groupAverageResponses']).T
 negatives=[dict(batch=int(i)+11,cell=responses['cellOrder'][int(c)],energyGroup=int(g),score=float(increments[i,c,g])) for i,c,g in np.argwhere(increments<0)]
 r.update(status='complete',statepointSHA256=identities,negativeIncrements=negatives,nonnegativeScreenPassed=not bool(negatives),
 perIterationResponses=rates.tolist(),finalBlockRefinement=refinement_checks(rates[30:50].mean(axis=0),rates[50:70].mean(axis=0)),
 hybridNegativeIncrements=reference['negativeIncrements'],hybridFinalBlockRefinement=reference['normalizedFinalBlocks'],
 cellOrder=responses['cellOrder'],foilOrder=responses['foilOrder'])
 save();print(json.dumps({k:r[k] for k in ['status','wallTimeS','nonnegativeScreenPassed','finalBlockRefinement']}))
except Exception as error:
 r.update(status='failed',error=str(error));save();raise

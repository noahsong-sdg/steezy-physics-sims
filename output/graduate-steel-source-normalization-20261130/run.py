from pathlib import Path
import hashlib,json,os,re,shutil,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_source_normalization import norm_records,unscaled_iterations
from steel_iteration_blocks import block_means
from steel_forward_response import refinement_checks
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source=Path('/Users/noahs/Developer/SALAMANDER/cardinal/contrib/openmc/src/random_ray/flat_source_domain.cpp')
record=json.loads((out/'instrumentation.json').read_text());assert sha(source)==record['instrumentedSHA256']
source.write_bytes((out/'original.cpp').read_bytes());assert sha(source)==record['originalSHA256']
for name in ['bin/openmc','lib/libopenmc.dylib']:
 p=out/'native'/name;p.parent.mkdir(parents=True,exist_ok=True)
 shutil.copy2(Path('/Users/noahs/Developer/SALAMANDER/cardinal/build/openmc')/name,p)
previous=root/'output/graduate-steel-iteration-blocks-20261130';run=out/'forward';run.mkdir()
for name in ['geometry.xml','materials.xml','tallies.xml']:shutil.copy2(previous/'forward'/name,run/name)
s=openmc.Settings.from_xml(previous/'forward/settings.xml');s.statepoint={'batches':list(range(11,81))};s.export_to_xml(run/'settings.xml')
inputs=[Path(__file__),out/'instrumentation.patch',out/'native/bin/openmc',out/'native/lib/libopenmc.dylib',root/'scientific/reactor-engineering/steel_source_normalization.py',*run.glob('*.xml')]
record.update(status='prepared',qualified=False,appIntegrationAllowed=False,sourceRestored=True,inputSHA256={str(p):sha(p) for p in inputs})
def save():(out/'campaign.json').write_text(json.dumps(record,indent=2)+'\n')
save();env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',DYLD_LIBRARY_PATH=str(out/'native/lib'))
start=time.monotonic()
try:
 with (run/'native.log').open('x') as log:
  result=subprocess.run(['/usr/bin/time','-l',str(out/'native/bin/openmc')],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=120)
 text=(run/'native.log').read_text()
 record.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'),maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',text).group(1)))
 save();assert result.returncode==0
 diagnostics=norm_records(text);sums=[];counts=[];identities={}
 for batch in range(11,81):
  path=run/f'statepoint.{batch}.h5';identities[str(path)]=sha(path)
  with openmc.StatePoint(path) as state:
   assert state.current_batch==batch
   t=state.get_tally(name='deep_group_flux');sums.append(t.sum.reshape(5,70));counts.append(t.num_realizations)
  if batch in [20,40,60,80]:
   with openmc.StatePoint(previous/'forward'/f'statepoint.{batch}.h5') as old:
    np.testing.assert_array_equal(sums[-1],old.get_tally(name='deep_group_flux').sum.reshape(5,70))
 assert counts==list(range(1,71))
 spectra,lengths=block_means(sums,counts);assert np.all(lengths==1)
 factors=np.array([r['factor'] for r in diagnostics]);raw=unscaled_iterations(spectra,factors)
 np.testing.assert_allclose(raw*factors[:,None,None],spectra,rtol=1e-14,atol=0)
 old=json.loads((previous/'campaign.json').read_text());responses=np.array(old['groupAverageResponses'])
 rates=spectra@responses.T;raw_rates=raw@responses.T
 record.update(status='complete',diagnostics=diagnostics,cellOrder=old['cellOrder'],foilOrder=old['foilOrder'],
 perIterationResponses=rates.tolist(),directlyUnscaledResponses=raw_rates.tolist(),statepointSHA256=identities,
 normalizedFinalBlocks=refinement_checks(rates[30:50].mean(axis=0),rates[50:70].mean(axis=0)),
 directlyUnscaledFinalBlocks=refinement_checks(raw_rates[30:50].mean(axis=0),raw_rates[50:70].mean(axis=0)),
 exactRetainedTallySums=True)
 save();print(json.dumps({k:record[k] for k in ['status','wallTimeS','normalizedFinalBlocks','directlyUnscaledFinalBlocks']}))
except Exception as error:
 record.update(status='failed',error=str(error));save();raise

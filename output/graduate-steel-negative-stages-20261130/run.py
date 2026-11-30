from pathlib import Path
import hashlib,json,os,re,shutil,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_negative_stages import audit_stages
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source=Path('/Users/noahs/Developer/SALAMANDER/cardinal/contrib/openmc/src/random_ray/flat_source_domain.cpp')
r=json.loads((out/'instrumentation.json').read_text());assert sha(source)==r['instrumentedSHA256']
source.write_bytes((out/'original.cpp').read_bytes());assert sha(source)==r['originalSHA256']
for name in ['bin/openmc','lib/libopenmc.dylib']:
 p=out/'native'/name;p.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(Path('/Users/noahs/Developer/SALAMANDER/cardinal/build/openmc')/name,p)
previous=root/'output/graduate-steel-iteration-blocks-20261130';run=out/'forward';run.mkdir()
for p in (previous/'forward').glob('*.xml'):shutil.copy2(p,run/p.name)
inputs=[Path(__file__),out/'instrumentation.patch',out/'native/bin/openmc',out/'native/lib/libopenmc.dylib',root/'scientific/reactor-engineering/steel_negative_stages.py',*run.glob('*.xml')]
r.update(status='prepared',sourceRestored=True,qualified=False,appIntegrationAllowed=False,inputSHA256={str(p):sha(p) for p in inputs})
def save():(out/'campaign.json').write_text(json.dumps(r,indent=2)+'\n')
save();start=time.monotonic()
env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',DYLD_LIBRARY_PATH=str(out/'native/lib'))
try:
 with (run/'native.log').open('x') as log:
  result=subprocess.run(['/usr/bin/time','-l',str(out/'native/bin/openmc')],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=120)
 text=(run/'native.log').read_text();r.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'),
 maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',text).group(1)))
 save();assert result.returncode==0
 for batch in [20,40,60,80]:
  with openmc.StatePoint(run/f'statepoint.{batch}.h5') as a,openmc.StatePoint(previous/'forward'/f'statepoint.{batch}.h5') as b:
   np.testing.assert_array_equal(a.get_tally(name='deep_group_flux').sum,b.get_tally(name='deep_group_flux').sum)
 signed=root/'output/graduate-steel-source-normalization-20261130/signed-diagnostic.json'
 expected={x['batch']:x['score'] for x in json.loads(signed.read_text())['negativeIncrements']}
 r.update(status='complete',exactRetainedTallySums=True,stages=audit_stages(text,expected),
          comparisonSHA256={str(signed):sha(signed),**{str(p):sha(p) for p in run.glob('*.h5')}})
 save();print(json.dumps(r['stages'],indent=2))
except Exception as error:
 r.update(status='failed',error=str(error));save();raise

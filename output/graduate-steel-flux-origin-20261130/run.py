from pathlib import Path
import difflib, hashlib, json, os, shutil, subprocess, sys, time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2]; out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_native_messages import typed_stage_messages,stage_messages
from steel_negative_stages import audit_stages
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
native=Path('/Users/noahs/Developer/SALAMANDER/cardinal/contrib/openmc')
build=native.parents[1]/'build/openmc'
source=native/'src/random_ray/flat_source_domain.cpp'
assert not subprocess.check_output(['git','status','--porcelain'],cwd=native).strip()
ray_source=native/'src/random_ray/random_ray.cpp'
ray_original=ray_source.read_bytes()
original=source.read_bytes(); (out/'original.cpp').write_bytes(original)
old=root/'output/graduate-steel-negative-stages-20261130'
patch=(old/'instrumentation.patch').read_text().replace('(simulation::current_batch == 67 || simulation::current_batch == 73)','(simulation::current_batch == 384)')
patch=patch.replace('g == 0) {','g == 0 && (sr == 9519 || sr == 9521 || sr == 10159)) {',1)
patch=patch.replace('if (model::tallies[task.tally_idx]->name_ == \"deep_group_flux\" && task.filter_idx == 69) {','if (true) {',1)
patch=patch.replace('for (const auto& task : source_regions_.tally_task(sr, g)) {','for (int observation = 0; observation < 1; observation++) {',1)
(out/'instrumentation.patch').write_text(patch)
record=dict(status='building',qualified=False,appIntegrationAllowed=False,originalSHA256=sha(source))
def save(): (out/'campaign.json').write_text(json.dumps(record,indent=2)+'\n')
save()
try:
 subprocess.run(['git','apply',str(out/'instrumentation.patch')],cwd=native,check=True)
 ray_text=ray_original.decode()
 ray_text=ray_text.replace('#include "openmc/constants.h"','#include "openmc/constants.h"\n#include "openmc/tallies/tally.h"\n#include "openmc/output.h"')
 marker='  switch (source_shape_) {'
 assert ray_text.count(marker)==1
 before='  const float observed_incoming = angular_flux_[0];\n'
 ray_text=ray_text.replace(marker,before+marker)
 marker='  default:\n    fatal_error("Unknown source shape for random ray transport.");\n  }\n}'
 assert ray_text.count(marker)==1
 observe='  if (simulation::current_batch == 384) {\n    auto found = domain_->source_region_map_.find(sr_key);\n    const int64_t region = found == domain_->source_region_map_.end() ? -1 : found->second;\n    const bool selected = region == 9519 || region == 9521 || region == 10159;\n    if ((selected && is_active) || observed_incoming > 1.0e-5f || srh.source(0) > 1.0e-5f) {\n      write_message(5, "ORIGIN_SEG,{},{},{},{},{},{},{},{},{},{},{},{},{},{},{},{}",\n        simulation::current_batch, id(), region, is_active, distance,\n        observed_incoming, srh.source(0), angular_flux_[0], delta_psi_[0],\n        r.x, r.y, r.z, u().x, u().y, u().z, srh.material());\n    }\n  }\n'
 ray_text=ray_text.replace(marker,marker[:-1]+observe+'}')
 ray_source.write_text(ray_text)
 import difflib
 (out/'ray-instrumentation.patch').write_text(''.join(difflib.unified_diff(ray_original.decode().splitlines(True),ray_text.splitlines(True),fromfile='a/src/random_ray/random_ray.cpp',tofile='b/src/random_ray/random_ray.cpp')))
 record['rayOriginalSHA256']=hashlib.sha256(ray_original).hexdigest()
 record['rayInstrumentedSHA256']=sha(ray_source)
 record['instrumentedSHA256']=sha(source)
 with (out/'build.log').open('x') as log:
  subprocess.run(['cmake','--build',str(build),'-j1'],stdout=log,stderr=subprocess.STDOUT,check=True)
 for name in ['bin/openmc','lib/libopenmc.dylib']:
  target=out/'native'/name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(build/name,target)
finally:
 source.write_bytes(original)
 ray_source.write_bytes(ray_original)
 record['sourceRestored']=sha(source)==record['originalSHA256'] and ray_source.read_bytes()==ray_original;save()
previous=root/'output/graduate-steel-candidate-forward-20261130/seed-2601'
run=out/'forward';run.mkdir()
for p in previous.glob('*.xml'):shutil.copy2(p,run/p.name)
manifest=json.loads((previous.parent/'campaign.json').read_text())['runs'][0]
for name,digest in manifest['xmlSHA256'].items():assert sha(run/name)==digest
record.update(status='running',inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'instrumentation.patch',out/'ray-instrumentation.patch',out/'native/bin/openmc',out/'native/lib/libopenmc.dylib',*run.glob('*.xml')]});save()
env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',DYLD_LIBRARY_PATH=str(out/'native/lib'))
start=time.monotonic()
with (run/'native.log').open('x') as log:
 result=subprocess.run(['/usr/bin/time','-l',str(out/'native/bin/openmc')],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT)
record.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'),status='analyzing');save()
assert result.returncode==0
arrays={}
for batch in range(101,401):
 p=previous/f'statepoint.{batch}.h5';assert sha(p)==manifest['statepointSHA256'][str(p)]
 with openmc.StatePoint(p,autolink=False) as a,openmc.StatePoint(run/p.name,autolink=False) as b:
  x=a.get_tally(name='deep_group_flux').sum;np.testing.assert_array_equal(x,b.get_tally(name='deep_group_flux').sum)
  if 381<=batch<=388:arrays[batch]=x.reshape(5,70).copy()
record.update(status='native-complete',exactRetainedTallySums=300,statepointSHA256={str(p):sha(p) for p in run.glob('statepoint.*.h5')});save()

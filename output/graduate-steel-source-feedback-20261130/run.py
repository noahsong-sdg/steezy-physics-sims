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
original=source.read_bytes(); (out/'original.cpp').write_bytes(original)
old=root/'output/graduate-steel-negative-stages-20261130'
patch=(old/'instrumentation.patch').read_text().replace('(simulation::current_batch == 67 || simulation::current_batch == 73)','(simulation::current_batch >= 382 && simulation::current_batch <= 388)')
(out/'instrumentation.patch').write_text(patch)
record=dict(status='building',qualified=False,appIntegrationAllowed=False,originalSHA256=sha(source))
def save(): (out/'campaign.json').write_text(json.dumps(record,indent=2)+'\n')
save()
try:
 subprocess.run(['git','apply',str(out/'instrumentation.patch')],cwd=native,check=True)
 text=source.read_text()
 marker='  simulation::time_update_src.start();\n'
 assert text.count(marker)==1
 text=text.replace(marker,marker+'  vector<int64_t> observed_regions;\n  if (simulation::current_batch >= 382 && simulation::current_batch <= 388) {\n    const vector<Position> points = {\n      Position{2.0140215196887192,64.47611111571757,2.770962973255602},\n      Position{3.94062201389261,66.801111107028,-2.0750463040858556},\n      Position{2.8721653232823945,73.77863969559478,1.3363483398342146},\n      Position{1.2120622832195918,72.86915631845629,2.6537785725677905}\n    };\n    for (const auto& point : points) {\n      GeometryState gs;\n      gs.r() = point;\n      gs.u() = {1.0, 0.0, 0.0};\n      if (!exhaustive_find_cell(gs)) fatal_error("Diagnostic point not found");\n      auto found = source_region_map_.find(lookup_source_region_key(gs));\n      if (found == source_region_map_.end()) fatal_error("Diagnostic region not found");\n      observed_regions.push_back(found->second);\n    }\n  }\n')
 marker='    update_single_neutron_source(srh);\n'
 assert text.count(marker)==1
 text=text.replace(marker,marker+'    for (int point = 0; point < observed_regions.size(); point++) {\n      if (observed_regions[point] != sr) continue;\n      const int material = srh.material();\n      const int temp = srh.temperature_idx();\n      const double density = srh.density_mult();\n      const double total = sigma_t_[(material * ntemperature_ + temp) * negroups_] * density;\n      for (int g = 0; g < negroups_; g++) {\n        const double scatter = sigma_s_[((material * ntemperature_ + temp) * negroups_) * negroups_ + g] * density;\n        write_message(5, "SRC_UPDATE,{},{},{},{},{},{},{},{},{}",\n          simulation::current_batch, point, sr, g, srh.scalar_flux_old(g),\n          scatter, total, srh.external_source(0), srh.source(0));\n      }\n    }\n')
 source.write_text(text)
 (out/'source-feedback.patch').write_text(''.join(difflib.unified_diff(original.decode().splitlines(True),text.splitlines(True),fromfile='a/src/random_ray/flat_source_domain.cpp',tofile='b/src/random_ray/flat_source_domain.cpp')))
 record['instrumentedSHA256']=sha(source)
 with (out/'build.log').open('x') as log:
  subprocess.run(['cmake','--build',str(build),'-j1'],stdout=log,stderr=subprocess.STDOUT,check=True)
 for name in ['bin/openmc','lib/libopenmc.dylib']:
  target=out/'native'/name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(build/name,target)
finally:
 source.write_bytes(original)
 record['sourceRestored']=sha(source)==record['originalSHA256'];save()
previous=root/'output/graduate-steel-candidate-forward-20261130/seed-2601'
run=out/'forward';run.mkdir()
for p in previous.glob('*.xml'):shutil.copy2(p,run/p.name)
manifest=json.loads((previous.parent/'campaign.json').read_text())['runs'][0]
for name,digest in manifest['xmlSHA256'].items():assert sha(run/name)==digest
record.update(status='running',inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'instrumentation.patch',out/'source-feedback.patch',out/'points.json',out/'native/bin/openmc',out/'native/lib/libopenmc.dylib',*run.glob('*.xml')]});save()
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

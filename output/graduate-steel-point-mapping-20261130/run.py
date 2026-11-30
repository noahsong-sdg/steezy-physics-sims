from pathlib import Path
import hashlib,json,os,re,shutil,subprocess,time
import numpy as np
import openmc
from messages import mappings
out=Path(__file__).resolve().parent;root=out.parents[1]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
refinement=root/'output/graduate-steel-ray-refinement-20261130/campaign.json'
assert json.loads(refinement.read_text())['status']=='complete','Wait for the existing campaign; do not overlap native runs.'
assert not (out/'campaign.json').exists()
build=json.loads((out/'build.json').read_text());assert build['status']=='built' and build['sourceRestored']
for path,digest in build['nativeSHA256'].items():assert sha(Path(path))==digest
previous=root/'output/graduate-steel-candidate-forward-20261130/seed-2601'
control_campaign=json.loads((previous.parent/'campaign.json').read_text());assert control_campaign['status']=='complete'
control=control_campaign['runs'][0]
for name,digest in control['xmlSHA256'].items():assert sha(previous/name)==digest
installed=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
cross_sections=Path(openmc.Materials.from_xml(previous/'materials.xml').cross_sections)
assert sha(cross_sections)==control_campaign['inputSHA256'][str(cross_sections)]
installed_library=installed.parents[1]/'lib/libopenmc.dylib'
inputs=[cross_sections,installed_library,Path(__file__),out/'messages.py',out/'build.json',refinement,previous.parent/'campaign.json',installed,root/'docs/requirements/studies/S-02-POINT-SOURCE-MAPPING.md']
r=dict(status='started',qualified=False,appIntegrationAllowed=False,runs=[],inputSHA256={str(p):sha(p) for p in inputs})
def save():(out/'campaign.json').write_text(json.dumps(r,indent=2)+'\n')
save()
try:
 for name,binary in [('control',installed),('diagnostic',out/'native/bin/openmc')]:
  run=out/name;run.mkdir()
  for filename in ['geometry.xml','materials.xml','tallies.xml']:shutil.copy2(previous/filename,run/filename)
  settings=openmc.Settings.from_xml(previous/'settings.xml');settings.particles=2000;settings.batches=2;settings.inactive=1
  settings.statepoint={'batches':[2]};settings.export_to_xml(run/'settings.xml')
  row=dict(name=name,xmlSHA256={p.name:sha(p) for p in run.glob('*.xml')});r['runs'].append(row);save()
  env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
  env.pop('DYLD_LIBRARY_PATH',None)
  if name=='diagnostic':env['DYLD_LIBRARY_PATH']=str(out/'native/lib')
  start=time.monotonic()
  with (run/'native.log').open('x') as log:result=subprocess.run([str(binary)],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT)
  row.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'));save();assert result.returncode==0
  row['statepointSHA256']=sha(run/'statepoint.2.h5');save()
 assert r['runs'][0]['xmlSHA256']==r['runs'][1]['xmlSHA256']
 with openmc.StatePoint(out/'control/statepoint.2.h5',autolink=False) as a,openmc.StatePoint(out/'diagnostic/statepoint.2.h5',autolink=False) as b:
  np.testing.assert_array_equal(a.get_tally(name='deep_group_flux').sum,b.get_tally(name='deep_group_flux').sum)
  np.testing.assert_array_equal(a.get_tally(name='deep_group_flux').sum_sq,b.get_tally(name='deep_group_flux').sum_sq)
 count=len(openmc.Settings.from_xml(out/'control/settings.xml').source)
 r['mappings']=mappings((out/'diagnostic/native.log').read_text(),count)
 r.update(status='complete',exactControlTallySums=True,exactControlTallySumSquares=True);save()
 print(json.dumps(dict(status=r['status'],components=count,cells=sorted(set(v['cell'] for v in r['mappings'])))))
except Exception as error:
 r.update(status='failed',error=str(error));save();raise

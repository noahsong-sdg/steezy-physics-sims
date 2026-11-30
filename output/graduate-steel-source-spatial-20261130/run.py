from pathlib import Path
import hashlib,json,os,shutil,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_source_mesh import refine_source_mesh
mapping=root/'output/graduate-steel-point-mapping-20261130'
sys.path.insert(0,str(mapping))
from messages import mappings
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert not (out/'campaign.json').exists()
build=json.loads((mapping/'build.json').read_text());assert build['status']=='built' and build['sourceRestored']
for name,digest in build['nativeSHA256'].items():assert sha(Path(name))==digest
source=root/'output/graduate-steel-candidate-forward-20261130/seed-2601'
control=json.loads((source.parent/'campaign.json').read_text());assert control['status']=='complete'
for name,digest in control['runs'][0]['xmlSHA256'].items():assert sha(source/name)==digest
xs=Path(openmc.Materials.from_xml(source/'materials.xml').cross_sections)
assert sha(xs)==control['inputSHA256'][str(xs)]
installed=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
inputs=[Path(__file__),root/'scientific/reactor-engineering/steel_source_mesh.py',root/'docs/requirements/studies/S-02-SOURCE-SPATIAL.md',source.parent/'campaign.json',mapping/'build.json',mapping/'messages.py',mapping/'evidence-audit.json',xs,installed,installed.parents[1]/'lib/libopenmc.dylib']
r=dict(status='started',qualified=False,appIntegrationAllowed=False,purpose='Local mesh preparation, not detector convergence',levels=[],inputSHA256={str(p):sha(p) for p in inputs})
def save():(out/'campaign.json').write_text(json.dumps(r,indent=2,allow_nan=False)+'\n')
save()
try:
 for h in [1.,.5,.25]:
  level=out/f'h-{h:g}';level.mkdir()
  settings=openmc.Settings.from_xml(source/'settings.xml')
  geometry=openmc.Geometry.from_xml(source/'geometry.xml',materials=openmc.Materials.from_xml(source/'materials.xml'))
  definition=refine_source_mesh(settings,geometry,h)
  settings.particles=2000;settings.batches=2;settings.inactive=1;settings.statepoint={'batches':[2]}
  row=dict(definition=definition,runs=[]);r['levels'].append(row);save()
  for name,binary in [('control',installed),('diagnostic',mapping/'native/bin/openmc')]:
   run=level/name;run.mkdir()
   for filename in ['geometry.xml','materials.xml','tallies.xml']:shutil.copy2(source/filename,run/filename)
   settings.export_to_xml(run/'settings.xml')
   item=dict(name=name,xmlSHA256={p.name:sha(p) for p in run.glob('*.xml')});row['runs'].append(item);save()
   env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1');env.pop('DYLD_LIBRARY_PATH',None)
   if name=='diagnostic':env['DYLD_LIBRARY_PATH']=str(mapping/'native/lib')
   start=time.monotonic()
   with (run/'native.log').open('x') as log:result=subprocess.run([str(binary)],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT)
   item.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'))
   statepoint=run/'statepoint.2.h5'
   if statepoint.exists():item['statepointSHA256']=sha(statepoint)
   save()
  row['mappings']=mappings((level/'diagnostic/native.log').read_text(),len(settings.source))
  row['nativeMappingPassed']=all(v['cell']==10 and v['meshBin']==10 for v in row['mappings'])
  row['nativePairCompleted']=all(v['nativeExitCode']==0 and 'statepointSHA256' in v for v in row['runs'])
  row['finiteExactTallyPair']=False
  if row['nativePairCompleted']:
   with openmc.StatePoint(level/'control/statepoint.2.h5',autolink=False) as a,openmc.StatePoint(level/'diagnostic/statepoint.2.h5',autolink=False) as b:
    pairs=[(getattr(a.get_tally(name='deep_group_flux'),field),getattr(b.get_tally(name='deep_group_flux'),field)) for field in ['sum','sum_sq']]
    row['finiteExactTallyPair']=bool(all(np.all(np.isfinite(x)) and np.all(np.isfinite(y)) and np.array_equal(x,y) for x,y in pairs))
  row['preparationPassed']=row['nativeMappingPassed'] and row['finiteExactTallyPair'];save()
 r.update(status='complete',allPreparationPassed=all(v['preparationPassed'] for v in r['levels']));save()
 print(json.dumps(dict(status=r['status'],allPreparationPassed=r['allPreparationPassed'],levels=[dict(h=v['definition']['halfWidthCm'],mapping=v['nativeMappingPassed'],finiteExactPair=v['finiteExactTallyPair']) for v in r['levels']])))
except Exception as error:
 r.update(status='failed',error=str(error));save();raise

from pathlib import Path
import hashlib,json,sys
import numpy as np
import openmc
from lxml import etree
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
mapping=root/'output/graduate-steel-point-mapping-20261130'
sys.path.insert(0,str(mapping))
from messages import mappings
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
campaign=out/'campaign.json';r=json.loads(campaign.read_text());assert r['status']=='complete'
for path,digest in r['inputSHA256'].items():assert sha(Path(path))==digest,path
build=json.loads((mapping/'build.json').read_text())
for path,digest in build['nativeSHA256'].items():assert sha(Path(path))==digest
source=root/'output/graduate-steel-candidate-forward-20261130/seed-2601'
control=json.loads((source.parent/'campaign.json').read_text())
for name,digest in control['runs'][0]['xmlSHA256'].items():assert sha(source/name)==digest
materials=openmc.Materials.from_xml(source/'materials.xml')
geometry=openmc.Geometry.from_xml(source/'geometry.xml',materials=materials)
cell_ids=set(geometry.get_all_cells());assert cell_ids==set(geometry.root_universe.cells)
assert [v['definition']['halfWidthCm'] for v in r['levels']]==[1.,.5,.25]
checks=[]
def canonical_without_changed_controls(path):
 tree=etree.parse(path,etree.XMLParser(remove_blank_text=True))
 for xpath in ['particles','batches','inactive','state_point','random_ray/source_region_meshes','mesh[@id="3"]']:
  for node in tree.findall(xpath):node.getparent().remove(node)
 return etree.tostring(tree,method='c14n')
for row in r['levels']:
 definition=row['definition'];h=definition['halfWidthCm'];level=out/f'h-{h:g}'
 assert definition['sourceBoxLowerCm']==[-h,-h,-h] and definition['sourceBoxUpperCm']==[h,0.,h]
 assert definition['exactSourceVolumeCm3']==4*h**3 and definition['sourceCentroidCm']==[0.,-h/2,0.]
 assert definition['unchangedGlobalMeshCells']==sorted(cell_ids-{10})
 assert np.hypot(h,h)<1.5 and h<13.5
 assert [v['name'] for v in row['runs']]==['control','diagnostic']
 for item in row['runs']:
  run=level/item['name'];assert sha(run/'native.log')==item['logSHA256']
  for name,digest in item['xmlSHA256'].items():assert sha(run/name)==digest
  for name in ['geometry.xml','materials.xml','tallies.xml']:assert sha(run/name)==sha(source/name)
  assert canonical_without_changed_controls(run/'settings.xml')==canonical_without_changed_controls(source/'settings.xml')
  s=openmc.Settings.from_xml(run/'settings.xml')
  assert (s.particles,s.batches,s.inactive,s.seed)==(2000,2,1,2601)
  pairs=s.random_ray['source_region_meshes'];assert len(pairs)==2
  global_mesh,global_domains=pairs[0];local,local_domains=pairs[1]
  assert isinstance(global_mesh,openmc.RegularMesh) and global_mesh.id==2
  assert isinstance(local,openmc.RectilinearMesh) and local.id==3
  assert all(isinstance(d,openmc.Cell) for d in global_domains+local_domains)
  global_ids=[d.id for d in global_domains];local_ids=[d.id for d in local_domains]
  assert global_ids==sorted(cell_ids-{10}) and local_ids==[10]
  assert len(global_ids)+len(local_ids)==len(cell_ids)
  np.testing.assert_array_equal(local.x_grid,[-1.5,-h,h,1.5]);np.testing.assert_array_equal(local.z_grid,local.x_grid)
  np.testing.assert_array_equal(local.y_grid,[-13.5,-h,0.])
  assert len(s.source)==36 and all(list(v.space.xyz)==[0.,0.,0.] for v in s.source)
  if 'statepointSHA256' in item:assert sha(run/'statepoint.2.h5')==item['statepointSHA256']
 assert row['runs'][0]['xmlSHA256']==row['runs'][1]['xmlSHA256']
 observed=mappings((level/'diagnostic/native.log').read_text(),36);assert observed==row['mappings']
 mapping_passed=all(v['cell']==10 and v['baseRegion']==9 and v['meshBin']==10 for v in observed)
 assert mapping_passed==row['nativeMappingPassed']
 completed=all(v['nativeExitCode']==0 and 'statepointSHA256' in v for v in row['runs'])
 assert completed==row['nativePairCompleted'];finite_exact=False
 if completed:
  with openmc.StatePoint(level/'control/statepoint.2.h5',autolink=False) as a,openmc.StatePoint(level/'diagnostic/statepoint.2.h5',autolink=False) as b:
   for state in [a,b]:assert state.current_batch==2 and state.get_tally(name='deep_group_flux').num_realizations==1
   pairs=[(getattr(a.get_tally(name='deep_group_flux'),field),getattr(b.get_tally(name='deep_group_flux'),field)) for field in ['sum','sum_sq']]
   finite_exact=bool(all(np.all(np.isfinite(x)) and np.all(np.isfinite(y)) and np.array_equal(x,y) for x,y in pairs))
 assert finite_exact==row['finiteExactTallyPair']
 assert row['preparationPassed']==(mapping_passed and finite_exact)
 checks.append(dict(halfWidthCm=h,sourceVolumeCm3=4*h**3,unchangedOtherCellAssignments=len(cell_ids)-1,nativeMappingPassed=mapping_passed,finiteExactTallyPair=finite_exact))
assert r['allPreparationPassed']==all(v['preparationPassed'] for v in r['levels'])
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,sourceSpatialConvergence='not-tested',checks=checks,inputSHA256={str(p):sha(p) for p in [Path(__file__),campaign,mapping/'build.json',mapping/'messages.py']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
print(json.dumps(result,indent=2))

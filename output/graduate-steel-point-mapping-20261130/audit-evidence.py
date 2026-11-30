from pathlib import Path
import hashlib,json,subprocess,sys
import numpy as np
import openmc
from lxml import etree
from messages import mappings
out=Path(__file__).resolve().parent;root=out.parents[1]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
campaign=out/'campaign.json';r=json.loads(campaign.read_text());assert r['status']=='complete'
build_path=out/'build.json';build=json.loads(build_path.read_text())
assert build['status']=='built' and build['sourceRestored']
assert build['nativeRevision']=='a533fcd7f39f9f20bd769a37723c20c009bde079'
for packet in [r,build]:
 for path,digest in packet['inputSHA256'].items():assert sha(Path(path))==digest,path
for path,digest in build['nativeSHA256'].items():assert sha(Path(path))==digest
native=Path('/Users/noahs/Developer/SALAMANDER/cardinal/contrib/openmc')
assert sha(native/'src/random_ray/flat_source_domain.cpp')==build['originalSHA256']
assert not subprocess.check_output(['git','status','--porcelain'],cwd=native).strip()
previous=root/'output/graduate-steel-candidate-forward-20261130/seed-2601'
assert [row['name'] for row in r['runs']]==['control','diagnostic']
for row in r['runs']:
 run=out/row['name'];assert row['nativeExitCode']==0
 assert sha(run/'native.log')==row['logSHA256']
 assert sha(run/'statepoint.2.h5')==row['statepointSHA256']
 for name,digest in row['xmlSHA256'].items():assert sha(run/name)==digest
 for name in ['geometry.xml','materials.xml','tallies.xml']:assert sha(run/name)==sha(previous/name)
 def unchanged_settings(path):
  tree=etree.parse(path,etree.XMLParser(remove_blank_text=True))
  for tag in ['particles','batches','inactive','state_point']:
   for node in tree.findall(tag):node.getparent().remove(node)
  return etree.tostring(tree,method='c14n')
 assert unchanged_settings(run/'settings.xml')==unchanged_settings(previous/'settings.xml')
 settings=openmc.Settings.from_xml(run/'settings.xml')
 assert (settings.particles,settings.batches,settings.inactive,settings.seed)==(2000,2,1,2601)
 with openmc.StatePoint(run/'statepoint.2.h5',autolink=False) as state:
  assert state.current_batch==2 and state.get_tally(name='deep_group_flux').num_realizations==1
assert r['runs'][0]['xmlSHA256']==r['runs'][1]['xmlSHA256']
with openmc.StatePoint(out/'control/statepoint.2.h5',autolink=False) as a,openmc.StatePoint(out/'diagnostic/statepoint.2.h5',autolink=False) as b:
 for field in ['sum','sum_sq']:np.testing.assert_array_equal(getattr(a.get_tally(name='deep_group_flux'),field),getattr(b.get_tally(name='deep_group_flux'),field))
settings=openmc.Settings.from_xml(out/'control/settings.xml')
assert all(list(s.space.xyz)==[0.,0.,0.] for s in settings.source)
observed=mappings((out/'diagnostic/native.log').read_text(),len(settings.source));assert observed==r['mappings']
geometry=openmc.Geometry.from_xml(out/'control/geometry.xml',materials=openmc.Materials.from_xml(out/'control/materials.xml'))
cells=geometry.get_all_cells();mesh=settings.random_ray['source_region_meshes'][0][0]
lower=np.array(mesh.lower_left);width=np.array(mesh.width);dimensions=np.array(mesh.dimension)
regions=[]
for cell_id,base,bin_index in sorted(set((v['cell'],v['baseRegion'],v['meshBin']) for v in observed)):
 cell=cells[cell_id];assert cell.fill is None or isinstance(cell.fill,openmc.Material)
 assert 0<=bin_index<int(np.prod(dimensions))
 index=np.array(np.unravel_index(bin_index,tuple(dimensions),order='F'))
 box_lower=lower+index*width;box_upper=box_lower+width
 clipped_lower=np.maximum(box_lower,cell.region.bounding_box.lower_left)
 clipped_upper=np.minimum(box_upper,cell.region.bounding_box.upper_right)
 assert np.all(clipped_lower<=clipped_upper)
 regions.append(dict(cell=cell_id,baseRegion=base,meshBin=bin_index,material='void' if cell.fill is None else cell.fill.id,cellRegion=str(cell.region),meshBoxLowerCm=box_lower.tolist(),meshBoxUpperCm=box_upper.tolist(),supportBoundingBoxLowerCm=clipped_lower.tolist(),supportBoundingBoxUpperCm=clipped_upper.tolist(),boundingBoxIsNotExactVolume=True))
near=[]
for y in [-1e-8,1e-8]:
 found=[o.id for o in geometry.find((0,y,0)) if isinstance(o,openmc.Cell)]
 near.append(dict(probePositionCm=[0,y,0],pythonCellPath=found,probeIsNotChangedPhysicalSource=True))
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,sourceComponents=len(observed),regions=regions,nearBoundaryProbes=near,exactControlTallySums=True,exactControlTallySumSquares=True,inputSHA256={str(p):sha(p) for p in [Path(__file__),campaign,build_path,native/'src/random_ray/flat_source_domain.cpp',native/'src/mesh.cpp']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
print(json.dumps(result,indent=2))

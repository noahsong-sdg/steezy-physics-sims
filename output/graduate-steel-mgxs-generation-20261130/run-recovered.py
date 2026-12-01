from pathlib import Path
import copy,hashlib,json,os,re,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_cadis_pilot import isotropic_importance_sources
from steel_multigroup_balance import library_balance
from published import XS,EXE

def sha(path):
 h=hashlib.sha256()
 with Path(path).open('rb') as stream:
  for block in iter(lambda:stream.read(1024*1024),b''):h.update(block)
 return h.hexdigest()
assert not (out/'campaign.recovered.json').exists(),'Retained recovery already exists.'
initial=json.loads((out/'campaign.json').read_text())
assert initial['runs'][0]['nativeExitCode']==0
assert sha(out/'beam-weighted/native.log')==initial['runs'][0]['logSHA256']
source=root/'output/physics-validation-followup/fng-str-onaxis-1001'
inputs=[source/name for name in ['geometry.xml','materials.xml','settings.xml']]
inputs += [Path(__file__),Path(EXE),XS,root/'docs/requirements/studies/S-02-MGXS-GENERATION.md',
 root/'scientific/reactor-engineering/steel_multigroup_balance.py',root/'scientific/reactor-engineering/steel_cadis_pilot.py',
 Path(openmc.__file__).parent/'model/model.py',Path(openmc.__file__).parent/'mgxs/mgxs.py']
inputs += [out/'run.py',out/'campaign.json',out/'launch.log']
r=dict(status='started',qualified=False,appIntegrationAllowed=False,runs=[],
 recovery='Link the summary for MGXS extraction and convert realization counts to int. Reuse completed beam-weighted transport.',
 inputSHA256={str(p):sha(p) for p in inputs})
def save():(out/'campaign.recovered.json').write_text(json.dumps(r,indent=2,allow_nan=False)+'\n')
save();env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',OPENMC_CROSS_SECTIONS=str(XS))
try:
 for case in ['beam-weighted','equal-groups']:
  run=out/case;reuse=run.exists()
  if reuse:assert case=='beam-weighted'
  else:run.mkdir()
  openmc.reset_auto_ids()
  original=openmc.Model.from_xml(geometry=source/'geometry.xml',materials=source/'materials.xml',settings=source/'settings.xml')
  original.settings.source=isotropic_importance_sources(original.settings.source,openmc.mgxs.GROUP_STRUCTURES['CASMO-70'])
  if not original.materials:original.materials=openmc.Materials(sorted(original.geometry.get_all_materials().values(),key=lambda m:m.id))
  for material in original.materials:
   material.name=re.sub(r'[^a-zA-Z0-9]','_',material.name or 'material')+f'_{material.id}'
  groups=openmc.mgxs.EnergyGroups(openmc.mgxs.GROUP_STRUCTURES['CASMO-70'])
  geometry,box=openmc.Model._create_stochastic_slab_geometry(original.materials)
  energy=None if case=='beam-weighted' else openmc.stats.Discrete((groups.group_edges[:-1]+groups.group_edges[1:])/2,np.ones(groups.num_groups))
  sources=original._create_mgxs_sources(groups,box,energy)
  settings=openmc.Settings();settings.temperature=copy.deepcopy(original.settings.temperature)
  settings.source=sources;settings.particles=2000;settings.batches=30;settings.inactive=10;settings.seed=1
  settings.run_mode='fixed source';settings.create_fission_neutrons=False
  settings.output={'summary':True,'tallies':False}
  model=openmc.Model(geometry=geometry,settings=settings)
  model.materials=openmc.Materials(geometry.get_all_materials().values());model.materials.cross_sections=str(XS)
  library=openmc.mgxs.Library(geometry);library.energy_groups=groups;library.correction=None
  library.mgxs_types=['total','absorption','nu-fission','fission','consistent nu-scatter matrix','multiplicity matrix','chi','kappa-fission']
  library.domain_type='material';library.domains=geometry.get_all_materials().values();library.by_nuclide=False
  library.check_library_for_openmc_mgxs();library.build_library();library.add_to_tallies(model.tallies,merge=True)
  export=run/'reconstructed-inputs' if reuse else run
  if reuse:export.mkdir()
  model.export_to_xml(directory=export)
  if reuse:
   for path in export.glob('*.xml'):assert sha(path)==initial['runs'][0]['xmlSHA256'][path.name]
  row=copy.deepcopy(initial['runs'][0]) if reuse else dict(case=case,status='started',xmlSHA256={p.name:sha(p) for p in run.glob('*.xml')})
  r['runs'].append(row);save()
  if not reuse:
   start=time.monotonic()
   with (run/'native.log').open('x') as log:
    native=subprocess.run([EXE],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=180)
   row.update(nativeExitCode=native.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'));save()
   assert native.returncode==0
  statepath=run/'statepoint.30.h5'
  with openmc.StatePoint(statepath) as state:
   row['realizations']=int(state.n_realizations);library.load_from_statepoint(state)
  mg=openmc.MGXSLibrary(groups)
  for material in library.domains:mg.add_xsdata(library.get_xsdata(material,xsdata_name=material.name))
  mg.export_to_hdf5(run/'mgxs.h5')
  row.update(status='complete',libraryBalance=library_balance(run/'mgxs.h5'),
             statepointSHA256=sha(statepath),librarySHA256=sha(run/'mgxs.h5'))
  save()
 r['status']='complete';save();print(json.dumps(dict(status='complete',balancePassed=[row['libraryBalance']['passed'] for row in r['runs']])))
except Exception as error:
 r.update(status='failed',error=str(error));save();raise

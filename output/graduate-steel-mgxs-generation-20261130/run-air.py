from pathlib import Path
import hashlib,json,os,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_multigroup_balance import library_balance
from published import XS,EXE
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
run=out/'air-isolated';run.mkdir()
source=root/'output/physics-validation-followup/fng-str-onaxis-1001'
materials=openmc.Materials.from_xml(source/'materials.xml')
air=next(material for material in materials if material.id==4);air.name='air_4'
groups=openmc.mgxs.EnergyGroups(openmc.mgxs.GROUP_STRUCTURES['CASMO-70'])
prism=openmc.model.RectangularPrism(100000.,100000.,boundary_type='reflective')
geometry=openmc.Geometry([openmc.Cell(fill=air,region=-prism)])
energy=openmc.stats.Discrete((groups.group_edges[:-1]+groups.group_edges[1:])/2,np.ones(groups.num_groups))
settings=openmc.Settings();settings.source=[openmc.IndependentSource(space=openmc.stats.Point(),energy=energy,strength=strength) for strength in [.01,.99]]
settings.temperature=openmc.Settings.from_xml(source/'settings.xml').temperature
settings.particles=2000;settings.batches=30;settings.inactive=10;settings.seed=1
settings.run_mode='fixed source';settings.create_fission_neutrons=False;settings.output={'summary':True,'tallies':False}
model=openmc.Model(geometry=geometry,settings=settings);model.materials=openmc.Materials([air]);model.materials.cross_sections=str(XS)
library=openmc.mgxs.Library(geometry);library.energy_groups=groups;library.correction=None
library.mgxs_types=['total','absorption','nu-fission','fission','consistent nu-scatter matrix','multiplicity matrix','chi','kappa-fission']
library.domain_type='material';library.domains=[air];library.by_nuclide=False
library.check_library_for_openmc_mgxs();library.build_library();library.add_to_tallies(model.tallies,merge=True)
model.export_to_xml(directory=run)
inputs=[Path(__file__),Path(EXE),XS,source/'materials.xml',source/'settings.xml',root/'docs/requirements/studies/S-02-AIR-ISOLATED.md',root/'scientific/reactor-engineering/steel_multigroup_balance.py']
r=dict(status='started',qualified=False,appIntegrationAllowed=False,inputSHA256={str(p):sha(p) for p in inputs},xmlSHA256={p.name:sha(p) for p in run.glob('*.xml')})
def save():(out/'air-isolated.json').write_text(json.dumps(r,indent=2,allow_nan=False)+'\n')
save()
try:
 start=time.monotonic()
 with (run/'native.log').open('x') as log:
  native=subprocess.run([EXE],cwd=run,env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',OPENMC_CROSS_SECTIONS=str(XS)),stdout=log,stderr=subprocess.STDOUT,timeout=180)
 r.update(nativeExitCode=native.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'));save();assert native.returncode==0
 with openmc.StatePoint(run/'statepoint.30.h5') as state:
  r['realizations']=int(state.n_realizations);library.load_from_statepoint(state)
 airlib=openmc.MGXSLibrary(groups);airlib.add_xsdata(library.get_xsdata(air,xsdata_name=air.name));airlib.export_to_hdf5(run/'mgxs.h5')
 r.update(status='complete',libraryBalance=library_balance(run/'mgxs.h5'),statepointSHA256=sha(run/'statepoint.30.h5'),librarySHA256=sha(run/'mgxs.h5'));save()
 print(json.dumps(dict(status=r['status'],balancePassed=r['libraryBalance']['passed'])))
except Exception as error:
 r.update(status='failed',error=str(error));save();raise

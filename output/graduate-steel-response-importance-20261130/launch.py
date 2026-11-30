from pathlib import Path
import hashlib,json,os,subprocess,sys,time
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_response_importance import configure
from steel_cadis_pilot import window_coverage
import openmc
model_path=root/'output/graduate-steel-full-energy-20261129/model.xml'
tally_path=root/'output/graduate-steel-full-energy-ce-2701/tallies.xml'
model,record=configure(model_path,tally_path)
run=out/'pilot';run.mkdir()
model.export_to_xml(run)
# Require a persisted source for each declared detector cell.
saved=openmc.Settings.from_xml(run/'settings.xml')
assert len(saved.random_ray['adjoint_source'])==5
record.update(status='prepared',qualified=False,appIntegrationAllowed=False)
env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
binary=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
paths=[model_path,tally_path,Path(__file__),root/'scientific/reactor-engineering/steel_response_importance.py',binary,*run.glob('*.xml')]
record['inputSHA256']={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
start=time.monotonic()
try:
 with (out/'native.log').open('x') as log:
  result=subprocess.run(['/usr/bin/time','-l',str(binary)],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=120)
 record.update(status='complete' if result.returncode==0 else 'failed',nativeExitCode=result.returncode)
except subprocess.TimeoutExpired:
 record.update(status='timeout',nativeExitCode=None)
record['wallTimeS']=time.monotonic()-start
record['logSHA256']=hashlib.sha256((out/'native.log').read_bytes()).hexdigest()
if record['status']=='complete':
 record['coverage']=window_coverage(openmc.WeightWindowsList.from_hdf5(run/'weight_windows.h5'))
 record['weightWindowsSHA256']=hashlib.sha256((run/'weight_windows.h5').read_bytes()).hexdigest()
(out/'pilot.json').write_text(json.dumps(record,indent=2)+'\n')
print(json.dumps({k:v for k,v in record.items() if k in ['status','nativeExitCode','wallTimeS','coverage']}))

from pathlib import Path
import hashlib,json,os,shutil,subprocess,time
root=Path('/Users/noahs/Developer/mass-spinner');out=Path(__file__).resolve().parent
previous=root/'output/graduate-steel-region-diagnostic-20261130'
source=Path('/Users/noahs/Developer/SALAMANDER/cardinal/contrib/openmc/src/random_ray/flat_source_domain.cpp')
record=json.loads((out/'instrumentation.json').read_text())
assert hashlib.sha256(source.read_bytes()).hexdigest()==record['instrumentedSHA256']
source.write_bytes((previous/'flat_source_domain.original.cpp').read_bytes())
assert hashlib.sha256(source.read_bytes()).hexdigest()==record['originalSHA256']
for part in ('bin/openmc','lib/libopenmc.dylib'):
 destination=out/'native'/part;destination.parent.mkdir(parents=True,exist_ok=True)
 shutil.copy2(Path('/Users/noahs/Developer/SALAMANDER/cardinal/build/openmc')/part,destination)
run=out/'replay';run.mkdir()
base=root/'output/graduate-steel-full-energy-20261129'
for p in base.glob('*.xml'):shutil.copy2(p,run/p.name)
env=dict(os.environ,OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1',FI_PROVIDER='tcp')
env['DYLD_LIBRARY_PATH']=str(out/'native/lib')
env['PATH']='/Users/noahs/Developer/salamander-env/envs/moose/bin:'+env['PATH']
start=time.monotonic();status='started';code=None
try:
 with (out/'replay.log').open('x') as log:
  result=subprocess.run(['/usr/bin/time','-l',str(out/'native/bin/openmc')],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=120)
 code=result.returncode;status='complete' if code==0 else 'failed'
except subprocess.TimeoutExpired:status='timeout'
record.update(status=status,exitCode=code,wallTimeS=time.monotonic()-start,timeoutS=120,threads=1,mpiProvider='tcp',sourceRestored=True)
paths=[out/'instrumentation.patch',out/'native/bin/openmc',out/'native/lib/libopenmc.dylib',out/'replay.log',*run.glob('*.xml')]
record['sha256']={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
(out/'replay.json').write_text(json.dumps(record,indent=2)+'\n');print(json.dumps({k:v for k,v in record.items() if k!='sha256'}))
if status!='complete':raise SystemExit('Diagnostic replay failed; preserve evidence.')

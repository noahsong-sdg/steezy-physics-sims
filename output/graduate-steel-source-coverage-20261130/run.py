from pathlib import Path
import hashlib,json,os,shutil,subprocess,time
import numpy as np
import openmc
from messages import coverage
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert not (out/'campaign.json').exists()
build=json.loads((out/'build.json').read_text());assert build['status']=='built' and build['sourceRestored']
for name,digest in build['nativeSHA256'].items():assert sha(Path(name))==digest
prepared=root/'output/graduate-steel-source-spatial-20261130'
preparation=json.loads((prepared/'campaign.json').read_text());assert preparation['allPreparationPassed']
response_path=root/'output/graduate-steel-iteration-blocks-20261130/campaign.json'
response=json.loads(response_path.read_text());matrix=np.array(response['groupAverageResponses'])
installed=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
xs=Path(openmc.Materials.from_xml(prepared/'h-1/control/materials.xml').cross_sections)
inputs=[Path(__file__),out/'messages.py',out/'build.json',prepared/'campaign.json',prepared/'evidence-audit.json',root/'docs/requirements/studies/S-02-SOURCE-COVERAGE.md',response_path,xs,installed,installed.parents[1]/'lib/libopenmc.dylib']
r=dict(status='started',qualified=False,appIntegrationAllowed=False,runs=[],cellOrder=response['cellOrder'],foilOrder=response['foilOrder'],inputSHA256={str(p):sha(p) for p in inputs})
def save():(out/'campaign.json').write_text(json.dumps(r,indent=2,allow_nan=False)+'\n')
save()
try:
 configs=[(h,seed,True) for h in [1.,.5,.25] for seed in [2601,2602]]+[(1.,2601,False)]
 for h,seed,diagnostic in configs:
  name=f'h-{h:g}-seed-{seed}'+('' if diagnostic else '-control');run=out/name;run.mkdir()
  source=prepared/f'h-{h:g}/control'
  record=next(v for v in preparation['levels'] if v['definition']['halfWidthCm']==h)['runs'][0]
  for filename,digest in record['xmlSHA256'].items():assert sha(source/filename)==digest
  for filename in ['geometry.xml','materials.xml','tallies.xml']:shutil.copy2(source/filename,run/filename)
  settings=openmc.Settings.from_xml(source/'settings.xml');settings.particles=5000;settings.batches=80;settings.inactive=10;settings.seed=seed
  settings.statepoint={'batches':list(range(11,81))};settings.export_to_xml(run/'settings.xml')
  row=dict(name=name,hCm=h,seed=seed,diagnostic=diagnostic,status='started',xmlSHA256={p.name:sha(p) for p in run.glob('*.xml')});r['runs'].append(row);save()
  env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1');env.pop('DYLD_LIBRARY_PATH',None)
  binary=installed
  if diagnostic:binary=out/'native/bin/openmc';env['DYLD_LIBRARY_PATH']=str(out/'native/lib')
  start=time.monotonic()
  with (run/'native.log').open('x') as log:result=subprocess.run([str(binary)],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT)
  row.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'));save()
  assert result.returncode==0
  if diagnostic:
   rows=coverage((run/'native.log').read_text());active=rows[10:]
   row['coverage']=rows;row['zeroTrackActiveIterations']=sum(v['activeTrackLengthCm']==0 for v in active)
   row['activeSegmentHits']=sum(v['activeSegments'] for v in active)
   row['activeTrackLengthCm']=sum(v['activeTrackLengthCm'] for v in active)
  sums=[];squares=[];identities={}
  for batch in range(11,81):
   path=run/f'statepoint.{batch}.h5';identities[str(path)]=sha(path)
   with openmc.StatePoint(path,autolink=False) as state:
    tally=state.get_tally(name='deep_group_flux');assert tally.num_realizations==batch-10
    sums.append(tally.sum.reshape(5,70));squares.append(tally.sum_sq.reshape(5,70))
  arrays=np.array(sums);assert np.all(np.isfinite(arrays)) and np.all(np.isfinite(squares))
  increments=np.diff(arrays,axis=0,prepend=np.zeros((1,5,70)))
  negatives=[dict(batch=int(i)+11,cell=r['cellOrder'][int(c)],energyGroup=int(g),score=float(increments[i,c,g])) for i,c,g in np.argwhere(increments<0)]
  rates=increments@matrix.T;total=rates.sum(axis=0)
  row.update(status='complete',statepointSHA256=identities,negativeIncrements=negatives,meanResponses=rates.mean(axis=0).tolist(),positiveResponses=int(np.count_nonzero(total>0)),maximumIterationResponseShare=(rates.max(axis=0)/total).tolist() if np.all(rates>=0) and np.all(total>0) else None)
  save()
 r['status']='complete';save();print('All seven native runs complete; coverage and signed responses retained.')
except Exception as error:
 r.update(status='failed',error=str(error));save();raise

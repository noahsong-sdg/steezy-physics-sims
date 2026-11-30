from pathlib import Path
import hashlib,json,os,re,subprocess,sys,time
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from official_fng import CELLS
from steel_fast_importance import load_multigroup_model
from steel_response_importance import group_average
from steel_forward_response import normalized_sources,refinement_checks
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
model_path=root/'output/graduate-steel-full-energy-20261129/model.xml'
tally_path=root/'output/graduate-steel-full-energy-ce-2701/tallies.xml'
edges=np.asarray(openmc.mgxs.GROUP_STRUCTURES['CASMO-70'])
responses={}
for tally in openmc.Tallies.from_xml(tally_path):
 if tally.name.endswith('_irdff_rr'):
  f=tally.find_filter(openmc.EnergyFunctionFilter)
  responses[tally.name]=group_average(f.energy,f.y,edges,f.interpolation)
names=sorted(responses);matrix=np.array([responses[name] for name in names])
binary=Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
record=dict(status='started',qualified=False,appIntegrationAllowed=False,foilOrder=names,
            cellOrder=CELLS[1][8:],groupEdgesEv=edges.tolist(),groupAverageResponses=matrix.tolist(),runs=[])
paths=[Path(__file__),model_path,tally_path,binary,root/'scientific/reactor-engineering/steel_forward_response.py',root/'scientific/reactor-engineering/steel_response_importance.py']
record['inputSHA256']={str(p):sha(p) for p in paths}
def save(): (out/'campaign.json').write_text(json.dumps(record,indent=2)+'\n')
save()
env=dict(os.environ,FI_PROVIDER='tcp',OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
try:
 for rays,batches,inactive in [(5000,20,10),(10000,20,10),(10000,40,20)]:
  run=out/f'forward-{rays}-{batches}';run.mkdir()
  model=load_multigroup_model(model_path)
  model.settings.random_ray['adjoint']=False
  model.settings.weight_window_generators=[]
  model.settings.particles=rays;model.settings.batches=batches;model.settings.inactive=inactive;model.settings.seed=2601
  tally=openmc.Tally(name='deep_group_flux');tally.filters=[openmc.CellFilter(CELLS[1][8:]),openmc.EnergyFilter(edges)];tally.scores=['flux']
  model.tallies=openmc.Tallies([tally]);model.export_to_xml(run)
  row=dict(rays=rays,batches=batches,inactive=inactive,seed=2601,xmlSHA256={p.name:sha(p) for p in run.glob('*.xml')})
  record['runs'].append(row);save();start=time.monotonic()
  with (run/'native.log').open('x') as log:
   result=subprocess.run(['/usr/bin/time','-l',str(binary)],cwd=run,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=120)
  text=(run/'native.log').read_text()
  row.update(nativeExitCode=result.returncode,wallTimeS=time.monotonic()-start,logSHA256=sha(run/'native.log'),
             maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size',text).group(1)))
  save();assert result.returncode==0
  statepoint=run/f'statepoint.{batches}.h5'
  with openmc.StatePoint(statepoint) as state:
   t=state.get_tally(name='deep_group_flux')
   assert list(t.find_filter(openmc.CellFilter).bins)==CELLS[1][8:]
   np.testing.assert_array_equal(t.find_filter(openmc.EnergyFilter).bins,np.column_stack((edges[:-1],edges[1:])))
   flux=t.mean.reshape(5,70)
  q,rates=normalized_sources(flux,matrix)
  np.testing.assert_allclose((q*flux).sum(axis=1),4.,rtol=1e-14,atol=0)
  row.update(flux=flux.tolist(),responseDenominators=rates.tolist(),sourceCoefficients=q.tolist(),statepointSHA256=sha(statepoint))
  save()
 record['rayRefinement']=refinement_checks(record['runs'][0]['responseDenominators'],record['runs'][1]['responseDenominators'])
 record['iterationRefinement']=refinement_checks(record['runs'][1]['responseDenominators'],record['runs'][2]['responseDenominators'])
 record['forwardScreenPassed']=record['rayRefinement']['passed'] and record['iterationRefinement']['passed']
 record['status']='complete';save()
 print(json.dumps({k:record[k] for k in ['status','forwardScreenPassed','rayRefinement','iterationRefinement']}))
except Exception as error:
 record.update(status='failed',error=str(error));save();raise

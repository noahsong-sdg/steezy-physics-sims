from pathlib import Path
import hashlib,json,sys
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_negative_stages import audit_stages
from steel_native_messages import stage_messages, typed_stage_messages
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
r=json.loads((out/'campaign.json').read_text());assert r['status']=='failed' and r['nativeExitCode']==0 and r['sourceRestored']
for path,digest in r['inputSHA256'].items():assert sha(Path(path))==digest,path
log=(out/'forward/native.log').read_text();assert sha(out/'forward/native.log')==r['logSHA256']
previous=root/'output/graduate-steel-iteration-blocks-20261130'
for p in (previous/'forward').glob('*.xml'):assert sha(p)==sha(out/'forward'/p.name)
for batch in [20,40,60,80]:
 with openmc.StatePoint(out/'forward'/f'statepoint.{batch}.h5') as a,openmc.StatePoint(previous/'forward'/f'statepoint.{batch}.h5') as b:
  np.testing.assert_array_equal(a.get_tally(name='deep_group_flux').sum,b.get_tally(name='deep_group_flux').sum)
signed_root=root/'output/graduate-steel-source-normalization-20261130'
signed=json.loads((signed_root/'signed-diagnostic.json').read_text());expected={x['batch']:x['score'] for x in signed['negativeIncrements']}
for batch in expected:
 arrays=[]
 for value in [batch-1,batch]:
  path=signed_root/'forward'/f'statepoint.{value}.h5';assert sha(path)==signed['statepointSHA256'][str(path)]
  with openmc.StatePoint(path) as state:arrays.append(state.get_tally(name='deep_group_flux').sum.reshape(5,70))
 assert float((arrays[1]-arrays[0])[0,69])==expected[batch]
normalized=typed_stage_messages(log)
rows=audit_stages(normalized,expected)
settings=openmc.Settings.from_xml(out/'forward/settings.xml')
box=settings.random_ray['ray_source'].space
simulation_volume=float(np.prod(np.array(box.upper_right)-box.lower_left))
add={tuple(map(int,p[1:3])):float(p[7]) for p in (line.split(',') for line in normalized.splitlines()) if p[0]=='NEG_ADD'}
for p in (line.split(',') for line in normalized.splitlines()):
 if p[0]=='NEG_FINAL':
  np.testing.assert_allclose(float(p[5])/simulation_volume,add[tuple(map(int,p[1:3]))],rtol=1e-14,atol=0)
result=dict(status='passed',selectedVolumeMatchesSimulationAverage=True,qualified=False,appIntegrationAllowed=False,exactRetainedTallySums=True,
 stages=rows,negativeFinalRegions=[x for x in rows if x['finalFlux']<0],
 statepointSHA256={str(p):sha(p) for p in (out/'forward').glob('*.h5')},
 inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',signed_root/'signed-diagnostic.json',root/'scientific/reactor-engineering/steel_native_messages.py']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
(out/'stage-rows.csv').write_text(stage_messages(log)+'\n')

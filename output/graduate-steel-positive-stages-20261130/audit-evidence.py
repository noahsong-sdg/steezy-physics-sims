"""Recheck replay identity and decompose observed positive flux contributions."""
from pathlib import Path
import hashlib,json,math,sys
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_native_messages import typed_stage_messages
from steel_negative_stages import audit_stages
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
r=json.loads((out/'campaign.json').read_text());assert r['status']=='analyzing'
assert r['sourceRestored'] and r['nativeExitCode']==0
for path,digest in r['inputSHA256'].items():assert sha(Path(path))==digest,path
assert sha(out/'forward/native.log')==r['logSHA256']
parent=root/'output/graduate-steel-candidate-forward-20261130'
reference=json.loads((parent/'campaign.json').read_text())['runs'][0]
for name,digest in reference['xmlSHA256'].items():assert sha(out/'forward'/name)==digest
xs=Path(openmc.Materials.from_xml(out/'forward/materials.xml').cross_sections)
generation_path=root/'output/graduate-steel-mgxs-generation-20261130/audit.json'
generation=json.loads(generation_path.read_text());assert sha(xs)==generation['inputSHA256'][str(xs)]
arrays={}
for batch in range(101,401):
 p=parent/'seed-2601'/f'statepoint.{batch}.h5';q=out/'forward'/p.name
 assert sha(p)==reference['statepointSHA256'][str(p)]
 with openmc.StatePoint(p,autolink=False) as a,openmc.StatePoint(q,autolink=False) as b:
  x=a.get_tally(name='deep_group_flux').sum
  np.testing.assert_array_equal(x,b.get_tally(name='deep_group_flux').sum)
  if 381<=batch<=388:arrays[batch]=x.reshape(5,70).copy()
expected={b:float((arrays[b]-arrays[b-1])[0,69]) for b in range(382,389)}
normalized=typed_stage_messages((out/'forward/native.log').read_text())
direct={b:math.fsum(float(line.split(',')[7]) for line in normalized.splitlines()
 if line.startswith(f'NEG_FINAL,{b},')) for b in expected}
# The cumulative subtraction loses precision for small increments. Bound only
# this comparison by the rounding scale of the two accumulated totals.
for b,value in direct.items():
 bound=2*(math.ulp(float(arrays[b][0,69]))+math.ulp(float(arrays[b-1][0,69])))
 assert abs(value-expected[b])<=bound
rows=audit_stages(normalized,direct)
settings=openmc.Settings.from_xml(out/'forward/settings.xml');assert settings.random_ray['volume_estimator']=='naive'
box=settings.random_ray['ray_source'].space
box_volume=math.prod(np.array(box.upper_right)-box.lower_left)
adds={};finals={}
for line in normalized.splitlines():
 p=line.split(',');key=tuple(map(int,p[1:3]))
 if p[0]=='NEG_ADD':adds[key]=p
 else:finals[key]=p
observations=[]
for key,p in adds.items():
 f=finals[key];delta,source,sigma_t,volume,after=map(float,p[4:9])
 tally_volume,normalization=map(float,f[5:7])
 correction=delta/(sigma_t*volume) if volume>0 else None
 observations.append(dict(batch=key[0],region=key[1],branch=p[13],iterationVolumeFraction=volume,
  meanVolumeFraction=tally_volume/box_volume,flatSource=source,transportCorrection=correction,
  finalFlux=float(f[4]),regionScore=float(f[7]),normalization=normalization,
  tallyToIterationVolumeRatio=tally_volume/box_volume/volume if volume>0 else None))
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,exactActiveTallySums=300,
 statepointSHA256={str(p):sha(p) for p in (out/'forward').glob('statepoint.*.h5')},observations=observations,stages=rows,cumulativeDifferenceRoundingChecked=True,inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',generation_path,
 root/'scientific/reactor-engineering/steel_negative_stages.py',root/'scientific/reactor-engineering/steel_native_messages.py']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(observations,indent=2))

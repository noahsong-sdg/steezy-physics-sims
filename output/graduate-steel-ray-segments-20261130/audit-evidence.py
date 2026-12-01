"""Audit read-only segment observations against the retained detector stages."""
from pathlib import Path
import hashlib,json,math,struct,sys
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_native_messages import stage_messages
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
f32=lambda value:struct.unpack('!f',struct.pack('!f',float(value)))[0]
r=json.loads((out/'campaign.json').read_text())
assert r['status']=='native-complete' and r['nativeExitCode']==0 and r['sourceRestored']
for path,digest in r['inputSHA256'].items():assert sha(Path(path))==digest,path
log_path=out/'forward/native.log';assert sha(log_path)==r['logSHA256']
parent=root/'output/graduate-steel-candidate-forward-20261130'
reference=json.loads((parent/'campaign.json').read_text())['runs'][0]
for name,digest in reference['xmlSHA256'].items():assert sha(out/'forward'/name)==digest
xs=Path(openmc.Materials.from_xml(out/'forward/materials.xml').cross_sections)
generation_path=root/'output/graduate-steel-mgxs-generation-20261130/audit.json'
generation=json.loads(generation_path.read_text());assert sha(xs)==generation['inputSHA256'][str(xs)]
for batch in range(101,401):
 p=parent/'seed-2601'/f'statepoint.{batch}.h5';q=out/'forward'/p.name
 assert sha(p)==reference['statepointSHA256'][str(p)]
 assert sha(q)==r['statepointSHA256'][str(q)]
 with openmc.StatePoint(p,autolink=False) as a,openmc.StatePoint(q,autolink=False) as b:
  np.testing.assert_array_equal(a.get_tally(name='deep_group_flux').sum,b.get_tally(name='deep_group_flux').sum)
# Reuse the tested fixed-width unwrapping algorithm with an explicit tag mapping.
messages=stage_messages(log_path.read_text().replace('NEG_ADD,','IGNORE_ADD,').replace('NEG_FINAL,','IGNORE_FINAL,').replace('RAY_SEG,','NEG_ADD,'))
rows=[]
for line in messages.splitlines():
 p=line.split(',')
 assert len(p)==16
 assert p[0]=='NEG_ADD' and int(p[1])==385
 ray,parent_region=map(int,p[2:4]);distance=float(p[4])
 incoming,source,sigma,tau,attenuation,delta=map(f32,p[5:11])
 xyz=list(map(float,p[11:14]));direction_xy=list(map(float,p[14:16]))
 assert all(map(math.isfinite,[distance,incoming,source,sigma,tau,attenuation,delta,*xyz,*direction_xy]))
 assert distance>0 and sigma>0 and 0<=attenuation<=1
 assert f32(sigma*distance)==tau
 assert f32(f32(incoming-source)*attenuation)==delta
 rows.append(dict(ray=ray,parentRegion=parent_region,distanceCm=distance,incomingFlux=incoming,
  flatSource=source,sigmaT=sigma,opticalDistance=tau,attenuation=attenuation,delta=delta,
  positionCm=xyz,directionXY=direction_xy))
assert rows
settings=openmc.Settings.from_xml(out/'forward/settings.xml')
assert settings.particles==5000 and settings.seed==2601 and settings.random_ray['volume_estimator']=='naive'
active_distance=settings.particles*settings.random_ray['distance_active']
previous=root/'output/graduate-steel-positive-stages-20261130/evidence-audit.json'
prior=json.loads(previous.read_text());assert prior['status']=='passed'
observations=[x for x in prior['observations'] if x['batch']==385]
stages=[x for x in prior['stages'] if x['batch']==385]
normalized_delta=math.fsum(x['delta'] for x in rows)/active_distance
expected_delta=math.fsum(x['delta'] for x in stages)
assert math.isclose(normalized_delta,expected_delta,rel_tol=1e-12,abs_tol=1e-24)
normalized_distance=math.fsum(x['distanceCm'] for x in rows)/active_distance
expected_distance=math.fsum(x['iterationVolumeFraction'] for x in observations)
assert math.isclose(normalized_distance,expected_distance,rel_tol=1e-12,abs_tol=1e-24)
by_ray={}
for x in rows:by_ray.setdefault(x['ray'],[]).append(x['delta'])
contributions=sorted((dict(ray=k,delta=math.fsum(v)) for k,v in by_ray.items()),key=lambda x:abs(x['delta']),reverse=True)
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,exactActiveTallySums=300,
 activeDistanceCm=active_distance,segmentCount=len(rows),rayCount=len(by_ray),normalizedDelta=normalized_delta,
 expectedDelta=expected_delta,normalizedDistance=normalized_distance,expectedDistance=expected_distance,
 rayContributions=contributions,segments=rows,inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',previous,generation_path,root/'scientific/reactor-engineering/steel_native_messages.py']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k not in ['segments','inputSHA256']},indent=2))

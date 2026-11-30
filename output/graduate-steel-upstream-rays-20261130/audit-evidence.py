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
from messages import upstream_messages
messages=upstream_messages(log_path.read_text())
rows=[]
for line in messages.splitlines():
 p=line.split(',');is_flat=len(p)==21
 assert len(p)==(21 if is_flat else 17)
 assert int(p[1])==385 and int(p[2]) in [1366,3255,3871,4442]
 assert p[3] in ['true','false']
 ray=int(p[2]);distance=float(p[6]);incoming=f32(p[7])
 assert distance>0
 if is_flat:
  source,sigma,tau,attenuation,delta=map(f32,p[8:13])
  assert f32(sigma*distance)==tau
  assert f32(f32(incoming-source)*attenuation)==delta
  outgoing=f32(incoming-delta);xyz=list(map(float,p[13:16]));direction=list(map(float,p[16:19]))
  external=f32(p[19]);present=int(p[20])
 else:
  external=f32(p[8]);xyz=list(map(float,p[9:12]));direction=list(map(float,p[12:15]))
  source=f32(p[15]);present=int(p[16]);delta=None
  outgoing=f32(incoming+external*distance)
 assert all(map(math.isfinite,[distance,incoming,source,outgoing,external,*xyz,*direction]))
 rows.append(dict(ray=ray,active=p[3]=='true',cellIndex=int(p[4]),materialIndex=int(p[5]),
  distanceCm=distance,incomingFlux=incoming,flatSource=source,externalSource=external,
  externalSourcePresent=present,outgoingFlux=outgoing,fluxIncrease=outgoing-incoming,
  delta=delta,positionCm=xyz,direction=direction,isFlat=is_flat))
assert {x['ray'] for x in rows}=={1366,3255,3871,4442}
previous=root/'output/graduate-steel-ray-segments-20261130/evidence-audit.json'
prior=json.loads(previous.read_text());assert prior['status']=='passed'
matched=[]
for target in prior['segments']:
 if target['ray']==2743:continue
 candidates=[x for x in rows if x['active'] and x['ray']==target['ray'] and x['positionCm']==target['positionCm'] and x['distanceCm']==target['distanceCm']]
 assert len(candidates)==1
 x=candidates[0]
 assert x['incomingFlux']==target['incomingFlux'] and x['flatSource']==target['flatSource'] and x['delta']==target['delta']
 matched.append(x)
summary=[]
for ray in [1366,3255,3871,4442]:
 path=[x for x in rows if x['ray']==ray]
 top=sorted(path,key=lambda x:x['fluxIncrease'],reverse=True)[:5]
 target=next(x for x in matched if x['ray']==ray)
 index=path.index(target)
 last_zero=next((j for j in range(index,-1,-1) if path[j]['incomingFlux']==0),0)
 upstream=sorted(path[last_zero:index],key=lambda x:x['fluxIncrease'],reverse=True)[:5]
 summary.append(dict(ray=ray,segmentCount=len(path),firstIncomingFlux=path[0]['incomingFlux'],largestIncreases=top,
  detectorSegmentIndex=index,lastZeroIncomingIndex=last_zero,largestUpstreamIncreases=upstream))
segment_path=out/'segments.json'
segment_path.write_text(json.dumps(rows,indent=2)+'\n')
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,exactActiveTallySums=300,
 segmentCount=len(rows),matchedDetectorSegments=matched,raySummary=summary,segmentsSHA256=sha(segment_path),
 inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'messages.py',out/'campaign.json',previous,generation_path,root/'scientific/reactor-engineering/steel_native_messages.py']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(summary,indent=2))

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
from messages import origin_messages,segment_delta
records=origin_messages(log_path.read_text()).splitlines()
segments=[];stages={}
for record in records:
 p=record.split(',')
 if p[0]=='ORIGIN_SEG':
  assert len(p)==17 and int(p[1])==384 and p[4] in ['true','false']
  incoming,source,outgoing,delta=map(f32,p[6:10])
  material=int(p[16])
  delta=segment_delta(incoming,source,outgoing,delta,float(p[5]),material)
  values=list(map(float,[p[5],*p[10:16]]))
  assert all(map(math.isfinite,[incoming,source,outgoing,*values]+([] if delta is None else [delta])))
  segments.append(dict(ray=int(p[2]),region=int(p[3]),active=p[4]=='true',distanceCm=float(p[5]),
   incomingFlux=incoming,flatSource=source,outgoingFlux=outgoing,delta=delta,
   positionCm=list(map(float,p[10:13])),direction=list(map(float,p[13:16])),materialIndex=int(p[16])))
 else:
  assert len(p)==14 and int(p[1])==384 and int(p[3])==0
  region=int(p[2]);assert region in [9519,9521,10159] and region not in stages
  values=list(map(float,p[4:12]));assert all(map(math.isfinite,values))
  delta,source,total,volume,after,scatter,old,rho=values;source=f32(source)
  assert p[12]=='false' and p[13]=='hit'
  assert math.isclose(delta/(total*volume)+source,after,rel_tol=1e-12,abs_tol=1e-24)
  stages[region]=dict(delta=delta,flatSource=source,sigmaT=total,iterationVolumeFraction=volume,finalFlux=after)
assert set(stages)=={9519,9521,10159}
settings=openmc.Settings.from_xml(out/'forward/settings.xml')
active_distance=settings.particles*settings.random_ray['distance_active']
previous=root/'output/graduate-steel-source-feedback-20261130/evidence-audit.json'
prior=json.loads(previous.read_text());assert prior['status']=='passed'
summary=[]
for region,stage in stages.items():
 selected=[x for x in segments if x['region']==region and x['active']]
 assert selected
 normalized_delta=math.fsum(x['delta'] for x in selected)/active_distance
 volume=math.fsum(x['distanceCm'] for x in selected)/active_distance
 assert math.isclose(normalized_delta,stage['delta'],rel_tol=1e-12,abs_tol=1e-24)
 assert math.isclose(volume,stage['iterationVolumeFraction'],rel_tol=1e-12,abs_tol=1e-24)
 expected=[x for x in prior['sourceUpdates'] if x['batch']==385 and x['region']==region]
 assert expected and all(x['oldGroupZeroFlux']==stage['finalFlux'] for x in expected)
 by_ray={}
 for x in selected:by_ray.setdefault(x['ray'],[]).append(x['delta'])
 contributions=sorted((dict(ray=k,delta=math.fsum(v)) for k,v in by_ray.items()),key=lambda x:abs(x['delta']),reverse=True)
 summary.append(dict(region=region,stage=stage,segmentCount=len(selected),rayContributions=contributions))
dominant={x['rayContributions'][0]['ray'] for x in summary};assert len(dominant)==1
ray=dominant.pop();path=[x for x in segments if x['ray']==ray]
target_indices={region:[i for i,x in enumerate(path) if x['region']==region and x['active']] for region in stages}
assert all(target_indices.values())
first_target=min(min(v) for v in target_indices.values())
source_candidates=[(i,x) for i,x in enumerate(path[:first_target]) if x['materialIndex']==-1 and x['flatSource']>0]
assert source_candidates
source_index,source_event=max(source_candidates,key=lambda pair:pair[1]['outgoingFlux']-pair[1]['incomingFlux'])
witness=dict(ray=ray,sourceSegmentIndex=source_index,sourceEvent=source_event,targetSegmentIndices=target_indices,
 contributionFractions={x['region']:x['rayContributions'][0]['delta']/math.fsum(y['delta'] for y in x['rayContributions']) for x in summary})
segment_path=out/'segments.json';segment_path.write_text(json.dumps(segments,indent=2)+'\n')
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,exactActiveTallySums=300,
 segmentCount=len(segments),dominantRayWitness=witness,selectedRegions=summary,segmentsSHA256=sha(segment_path),
 inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'messages.py',out/'campaign.json',previous,generation_path]})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(summary,indent=2))

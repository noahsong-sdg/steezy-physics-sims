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
# Select explicit records. A full-width final fragment can precede a new tag.
records=[];current=None
for line in log_path.read_text().splitlines():
 fragment=line.strip()
 if fragment.startswith('SRC_UPDATE,'):
  if current is not None:records.append(current)
  current=fragment
 elif current is not None:
  if line.startswith(' ') and fragment and not any(c.isspace() for c in fragment) and not fragment.startswith(('NEG_ADD,','NEG_FINAL,')):
   assert len(line)<=81
   current+=fragment
  else:records.append(current);current=None
 if current is not None and len(line)<81:records.append(current);current=None
if current is not None:records.append(current)
entries={}
for record in records:
 p=record.split(',');assert len(p)==10
 batch,point,region,group=map(int,p[1:5])
 assert batch in range(382,389) and point in range(4) and region>=0 and group in range(70)
 old,scatter,total=map(float,p[5:8]);external,source=map(f32,p[8:10])
 assert all(map(math.isfinite,[old,scatter,total,external,source])) and total>0
 key=(batch,point);entries.setdefault(key,{})
 assert group not in entries[key]
 entries[key][group]=(region,old,scatter,total,external,source)
assert set(entries)=={(b,p) for b in range(382,389) for p in range(4)}
# This assembly has no fission source. Verify that premise in the input data.
import h5py
with h5py.File(xs) as library:
 def inspect(name,item):
  if isinstance(item,h5py.Dataset) and 'fission' in name.lower():assert not np.any(item[()])
 library.visititems(inspect)
previous=root/'output/graduate-steel-upstream-rays-20261130/evidence-audit.json'
prior=json.loads(previous.read_text());assert prior['status']=='passed'
points=json.loads((out/'points.json').read_text())
for point,row in enumerate(prior['raySummary']):
 x=row['largestUpstreamIncreases'][0]
 assert points[point]==[v+u*x['distanceCm']/2 for v,u in zip(x['positionCm'],x['direction'])]
results=[]
for (batch,point),groups in sorted(entries.items()):
 assert set(groups)==set(range(70))
 region,old,scatter,total,external,source=groups[0]
 assert len({(v[0],v[3],v[4],v[5]) for v in groups.values()})==1
 terms=[groups[g][1]*groups[g][2] for g in range(70)]
 accumulated=0.0
 for term in terms:accumulated+=term
 reconstructed=f32(f32(accumulated/total)+external)
 assert reconstructed==source
 if batch==385:assert source==prior['raySummary'][point]['largestUpstreamIncreases'][0]['flatSource']
 results.append(dict(batch=batch,point=point,region=region,oldGroupZeroFlux=old,
  sigmaT=total,selfScatter=scatter,externalSource=external,updatedSource=source,
  sameGroupContribution=terms[0]/total,otherGroupContribution=math.fsum(terms[1:])/total,
  nonzeroOtherGroups=[g for g in range(1,70) if terms[g]!=0]))
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,exactActiveTallySums=300,
 sourceUpdates=results,inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',previous,generation_path]})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(results,indent=2))

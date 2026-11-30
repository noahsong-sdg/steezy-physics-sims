from pathlib import Path
import hashlib,json,subprocess,sys
import numpy as np
import openmc
from lxml import etree
from messages import coverage
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
campaign=out/'campaign.json';r=json.loads(campaign.read_text());assert r['status']=='complete'
for path,digest in r['inputSHA256'].items():assert sha(Path(path))==digest,path
build=json.loads((out/'build.json').read_text());assert build['status']=='built' and build['sourceRestored']
for field in ['inputSHA256','nativeSHA256']:
 for path,digest in build[field].items():assert sha(Path(path))==digest,path
native=Path('/Users/noahs/Developer/SALAMANDER/cardinal/contrib/openmc')
assert sha(native/'src/random_ray/flat_source_domain.cpp')==build['originalSHA256']
assert not subprocess.check_output(['git','status','--porcelain'],cwd=native).strip()
prepared=root/'output/graduate-steel-source-spatial-20261130'
preparation=json.loads((prepared/'campaign.json').read_text())
response_path=root/'output/graduate-steel-iteration-blocks-20261130/campaign.json'
response=json.loads(response_path.read_text());matrix=np.array(response['groupAverageResponses'])
assert r['cellOrder']==response['cellOrder'] and r['foilOrder']==response['foilOrder']
expected=[(h,seed,True) for h in [1.,.5,.25] for seed in [2601,2602]]+[(1.,2601,False)]
assert [(v['hCm'],v['seed'],v['diagnostic']) for v in r['runs']]==expected
checks=[]
def unchanged_settings(path):
 tree=etree.parse(path,etree.XMLParser(remove_blank_text=True))
 for tag in ['particles','batches','inactive','seed','state_point']:
  for node in tree.findall(tag):node.getparent().remove(node)
 return etree.tostring(tree,method='c14n')
for row in r['runs']:
 run=out/row['name'];source=prepared/f"h-{row['hCm']:g}/control"
 assert row['status']=='complete' and row['nativeExitCode']==0
 assert sha(run/'native.log')==row['logSHA256']
 for filename,digest in row['xmlSHA256'].items():assert sha(run/filename)==digest
 record=next(v for v in preparation['levels'] if v['definition']['halfWidthCm']==row['hCm'])['runs'][0]
 for filename,digest in record['xmlSHA256'].items():assert sha(source/filename)==digest
 for filename in ['geometry.xml','materials.xml','tallies.xml']:assert sha(run/filename)==sha(source/filename)
 assert unchanged_settings(run/'settings.xml')==unchanged_settings(source/'settings.xml')
 settings=openmc.Settings.from_xml(run/'settings.xml')
 assert (settings.particles,settings.batches,settings.inactive,settings.seed)==(5000,80,10,row['seed'])
 arrays=[]
 for batch in range(11,81):
  path=run/f'statepoint.{batch}.h5';assert sha(path)==row['statepointSHA256'][str(path)]
  with openmc.StatePoint(path,autolink=False) as state:
   assert state.current_batch==batch
   tally=state.get_tally(name='deep_group_flux');assert tally.num_realizations==batch-10
   assert list(tally.find_filter(openmc.CellFilter).bins)==r['cellOrder']
   assert np.all(np.isfinite(tally.sum)) and np.all(np.isfinite(tally.sum_sq))
   arrays.append(tally.sum.reshape(5,70))
 increments=np.diff(arrays,axis=0,prepend=np.zeros((1,5,70)))
 negatives=[dict(batch=int(i)+11,cell=r['cellOrder'][int(c)],energyGroup=int(g),score=float(increments[i,c,g])) for i,c,g in np.argwhere(increments<0)]
 assert negatives==row['negativeIncrements']
 rates=increments@matrix.T;total=rates.sum(axis=0)
 np.testing.assert_array_equal(rates.mean(axis=0),row['meanResponses'])
 assert row['positiveResponses']==int(np.count_nonzero(total>0))
 if np.all(rates>=0) and np.all(total>0):np.testing.assert_array_equal(rates.max(axis=0)/total,row['maximumIterationResponseShare'])
 else:assert row['maximumIterationResponseShare'] is None
 if row['diagnostic']:
  observed=coverage((run/'native.log').read_text());assert observed==row['coverage']
  assert all(a['discoveredEmittingRegions']<=b['discoveredEmittingRegions'] for a,b in zip(observed,observed[1:]))
  active=observed[10:];lengths=np.array([v['activeTrackLengthCm'] for v in active])
  assert row['zeroTrackActiveIterations']==int(np.count_nonzero(lengths==0))
  assert row['activeSegmentHits']==observed[-1]['cumulativeActiveSegments']-observed[9]['cumulativeActiveSegments']
  assert row['activeTrackLengthCm']==sum(v['activeTrackLengthCm'] for v in active)
  total_distance=5000*settings.random_ray['distance_active']*70
  box=settings.random_ray['ray_source'].space
  domain_volume=float(np.prod(np.array(box.upper_right)-box.lower_left))
  exact_volume=4*row['hCm']**3
  # Post-hoc geometric expectation under uniform, isotropic stationary tracks.
  expected_entries=total_distance*4*row['hCm']**2/domain_volume
  expected_starts=5000*70*exact_volume/domain_volume
  checks.append(dict(hCm=row['hCm'],seed=row['seed'],zeroTrackActiveIterations=row['zeroTrackActiveIterations'],activeIterations=70,activeSegmentHits=row['activeSegmentHits'],activeTrackLengthCm=row['activeTrackLengthCm'],geometricVolumeCm3=exact_volume,expectedActiveSegmentsUniformIsotropic=expected_entries+expected_starts,expectedActiveTrackLengthUniformIsotropicCm=total_distance*exact_volume/domain_volume,trackFractionVolumeEstimateCm3=float(lengths.sum()/total_distance*domain_volume),largestIterationTrackShare=float(lengths.max()/lengths.sum()) if lengths.sum()>0 else None,negativeGroupIncrements=len(negatives),positiveResponses=row['positiveResponses']))
a=r['runs'][0];b=r['runs'][-1];assert a['xmlSHA256']==b['xmlSHA256']
for batch in range(11,81):
 with openmc.StatePoint(out/a['name']/f'statepoint.{batch}.h5',autolink=False) as x,openmc.StatePoint(out/b['name']/f'statepoint.{batch}.h5',autolink=False) as y:
  for field in ['sum','sum_sq']:np.testing.assert_array_equal(getattr(x.get_tally(name='deep_group_flux'),field),getattr(y.get_tally(name='deep_group_flux'),field))
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,sourceSpatialConvergence='not-tested',exactInstrumentedControlStatepoints=70,checks=checks,interpretation='Coverage and concentration only; no confidence interval, independence, or physical acceptance inferred.',inputSHA256={str(p):sha(p) for p in [Path(__file__),campaign,out/'build.json',response_path]})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
print(json.dumps(result,indent=2))

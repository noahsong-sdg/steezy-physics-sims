from pathlib import Path
import hashlib,json
import numpy as np
import openmc
out=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
campaign_path=out/'campaign.json';campaign=json.loads(campaign_path.read_text())
assert campaign['status']=='complete'
response_path=out.parents[1]/'output/graduate-steel-iteration-blocks-20261130/campaign.json'
response=json.loads(response_path.read_text());matrix=np.array(response['groupAverageResponses'])
records=[]
for run in campaign['runs']:
 assert not run['negativeIncrements']
 cumulative=[]
 for batch in range(101,401):
  path=out/f"seed-{run['seed']}/statepoint.{batch}.h5"
  assert sha(path)==run['statepointSHA256'][str(path)]
  with openmc.StatePoint(path,autolink=False) as state:cumulative.append(state.get_tally(name='deep_group_flux').sum.reshape(5,70))
 increments=np.diff(np.array(cumulative),axis=0,prepend=np.zeros((1,5,70)))
 rates=increments@matrix.T;assert np.all(rates>=0)
 blocks=[]
 for index,start in enumerate([0,100,200]):
  values=rates[start:start+100];total=values.sum(axis=0);assert np.all(total>0)
  descending=np.sort(values,axis=0)[::-1]
  half_count=np.argmax(np.cumsum(descending,axis=0)>=.5*total,axis=0)+1
  # These describe concentration of scores, not independent sample counts.
  blocks.append(dict(firstBatch=start+101,lastBatch=start+200,
                     maximumIterationShare=(values.max(axis=0)/total).tolist(),
                     maximumIterationBatch=(np.argmax(values,axis=0)+start+101).tolist(),
                     iterationsForHalfResponse=half_count.tolist(),
                     secondHalfToFirstHalfRatio=(values[50:].sum(axis=0)/values[:50].sum(axis=0)).tolist()))
  np.testing.assert_allclose(values.mean(axis=0),run['blockResponses'][index],rtol=1e-14)
 records.append(dict(seed=run['seed'],blocks=blocks))
result=dict(status='passed',purpose='Post-hoc descriptive diagnosis; no new acceptance decision or independence assumption.',
            cellOrder=campaign['cellOrder'],foilOrder=campaign['foilOrder'],runs=records,
            inputSHA256={str(p):sha(p) for p in [Path(__file__),campaign_path,response_path]})
(out/'iteration-profile.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
for run in records:
 block=run['blocks'][-1];print(run['seed'],'max single iteration share',np.max(block['maximumIterationShare']),
                            'fewest iterations for half response',np.min(block['iterationsForHalfResponse']),
                            'half-block ratio range',np.min(block['secondHalfToFirstHalfRatio']),np.max(block['secondHalfToFirstHalfRatio']))

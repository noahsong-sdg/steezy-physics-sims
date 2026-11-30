from pathlib import Path
import hashlib,json,math,sys
import numpy as np
import openmc
from lxml import etree
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_forward_response import normalized_sources,refinement_checks
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
record=json.loads((out/'campaign.json').read_text());assert record['status']=='complete'
for path,digest in record['inputSHA256'].items():assert sha(Path(path))==digest,path
matrix=np.asarray(record['groupAverageResponses'])
base=root/'output/graduate-steel-full-energy-20261129'
sources=lambda path:[etree.tostring(e,method='c14n') for e in etree.parse(path).findall('source')]
errors=[]
assert len(record['runs'])==3
for row in record['runs']:
 run=out/f"forward-{row['rays']}-{row['batches']}"
 assert row['nativeExitCode']==0
 assert sha(run/'native.log')==row['logSHA256']
 for name,digest in row['xmlSHA256'].items():assert sha(run/name)==digest,name
 for name in ['geometry.xml','materials.xml']:assert sha(run/name)==sha(base/name),name
 assert sources(run/'settings.xml')==sources(base/'settings.xml')
 settings=openmc.Settings.from_xml(run/'settings.xml')
 assert settings.random_ray['adjoint'] is False and not settings.weight_window_generators
 assert settings.particles==row['rays'] and settings.batches==row['batches'] and settings.inactive==row['inactive'] and settings.seed==2601
 path=run/f"statepoint.{row['batches']}.h5";assert sha(path)==row['statepointSHA256']
 with openmc.StatePoint(path) as state:
  t=state.get_tally(name='deep_group_flux')
  assert list(t.find_filter(openmc.CellFilter).bins)==record['cellOrder']
  flux=t.mean.reshape(5,70)
 np.testing.assert_array_equal(flux,row['flux'])
 q,rates=normalized_sources(flux,matrix)
 np.testing.assert_array_equal(rates,row['responseDenominators']);np.testing.assert_array_equal(q,row['sourceCoefficients'])
 independent=np.array([[math.fsum(float(a)*float(b) for a,b in zip(phi,response)) for response in matrix] for phi in flux])
 error=float(np.max(np.abs(independent-rates)/rates));assert error<1e-14;errors.append(error)
 np.testing.assert_allclose((q*flux).sum(axis=1),4.,rtol=1e-14,atol=0)
assert record['rayRefinement']==refinement_checks(record['runs'][0]['responseDenominators'],record['runs'][1]['responseDenominators'])
assert record['iterationRefinement']==refinement_checks(record['runs'][1]['responseDenominators'],record['runs'][2]['responseDenominators'])
assert record['forwardScreenPassed']==(record['rayRefinement']['passed'] and record['iterationRefinement']['passed'])
result=dict(status='passed',forwardScreenPassed=record['forwardScreenPassed'],qualified=False,appIntegrationAllowed=False,
            maximumIndependentSummationDifference=max(errors),
            inputSHA256={str(p):sha(p) for p in [Path(__file__),out/'campaign.json',root/'scientific/reactor-engineering/steel_forward_response.py']})
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))

from pathlib import Path
import hashlib,json,sys
from lxml import etree
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_precision import seed_checks
from official_fng import CELLS
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
pilot=json.loads((out/'pilot.json').read_text())
assert pilot['nativeExitCode']==0 and pilot['coverage']['usable']
for name,digest in pilot['inputSHA256'].items():assert sha(Path(name))==digest,name
assert sha(out/'pilot/weight_windows.h5')==pilot['weightWindowsSHA256']
saved=openmc.Settings.from_xml(out/'pilot/settings.xml')
assert all(g.targets is None for g in saved.weight_window_generators)
assert [s.constraints['domain_ids'][0] for s in saved.random_ray['adjoint_source']]==CELLS[1][8:]
for source in saved.random_ray['adjoint_source']:
 np.testing.assert_allclose(source.energy.p,pilot['combinedShape'],rtol=1e-15,atol=0)
 np.testing.assert_allclose(source.energy.x,(np.array(pilot['groupEdgesEv'][:-1])+pilot['groupEdgesEv'][1:])/2,rtol=0,atol=0)
campaign=json.loads((out/'ce-campaign-r2.json').read_text());precision=json.loads((out/'precision.json').read_text())
assert len(campaign['runs'])==2 and {r['seed'] for r in campaign['runs']}=={2701,2801}
for row in campaign['runs']:
 assert row['nativeExitCode']==0
 run=out/f"ce-r2-{row['seed']}"
 assert sha(run/'run.log')==row['logSHA256']
 baseline=root/f"output/graduate-steel-full-energy-ce-{row['seed']}"
 for name in ['geometry.xml','materials.xml','tallies.xml']:assert sha(run/name)==sha(baseline/name),name
 sources=lambda directory:[etree.tostring(e,method='c14n') for e in etree.parse(directory/'settings.xml').findall('source')]
 assert sources(run)==sources(baseline)
for path,digest in precision['inputSHA256'].items():assert sha(Path(path))==digest,path
assert precision['independentSeedChecks']==seed_checks(*[r['deep'] for r in precision['records']])
summary=dict(status='passed',qualified=False,appIntegrationAllowed=False,
 positiveDeepResponses=[sum(r['positiveScore'] for r in run['deep']) for run in precision['records']],
 precisionPairsPassed=sum(r['passed'] for r in precision['independentSeedChecks']),
 detectorPairs=len(precision['independentSeedChecks']),
 scope='Evidence integrity and unchanged CE physics; precision acceptance is separate.')
summary['inputSHA256']={str(p):sha(p) for p in [Path(__file__),out/'pilot.json',out/'precision.json',out/'ce-campaign-r2.json',out/'run-ce-r2.py']}
(out/'evidence-audit.json').write_text(json.dumps(summary,indent=2)+'\n');print(json.dumps(summary,indent=2))

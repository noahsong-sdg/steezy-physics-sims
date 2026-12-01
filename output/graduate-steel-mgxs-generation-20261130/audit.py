from pathlib import Path
import hashlib,json,sys
import h5py
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2];out=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_multigroup_balance import library_balance, require_balanced_library
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
control=json.loads((out/'campaign.recovered.json').read_text());isolated=json.loads((out/'air-isolated.json').read_text())
assert control['status']==isolated['status']=='complete'
for record in [control,isolated]:
 for name,digest in record['inputSHA256'].items():assert sha(name)==digest,name
for row in control['runs']+[dict(case='air-isolated',**isolated)]:
 run=out/row['case'];assert row['nativeExitCode']==0
 for name,digest in row['xmlSHA256'].items():assert sha(run/name)==digest
 assert sha(run/'native.log')==row['logSHA256']
 assert sha(run/'statepoint.30.h5')==row['statepointSHA256']
 assert sha(run/'mgxs.h5')==row['librarySHA256']
 assert library_balance(run/'mgxs.h5')==row['libraryBalance']

old=root/'output/physics-validation-continuation/fng-cadis-pilot-v5/mgxs.h5'
old_digest=sha(old)
assert old_digest=='2a008a3f190f93b99ab5ee05601e450cc4abf4511278c5c92068114736ac2ecb'
def same_group(a,b):
 assert set(a.attrs)==set(b.attrs)
 for key in a.attrs:np.testing.assert_array_equal(a.attrs[key],b.attrs[key])
 assert set(a)==set(b)
 for key in a:
  if isinstance(a[key],h5py.Dataset):np.testing.assert_array_equal(a[key][()],b[key][()])
  else:same_group(a[key],b[key])
with h5py.File(old) as original,h5py.File(out/'beam-weighted/mgxs.h5') as replay:same_group(original,replay)
# The slab physics is unchanged; the generation-source mixture changes.
from lxml import etree
from copy import deepcopy
for name in ['geometry.xml','materials.xml','tallies.xml']:
 assert sha(out/'beam-weighted'/name)==sha(out/'equal-groups'/name)
def without_sources(path):
 tree=etree.parse(path,etree.XMLParser(remove_blank_text=True))
 for source in tree.findall('source'):source.getparent().remove(source)
 return etree.tostring(tree,method='c14n')
assert without_sources(out/'beam-weighted/settings.xml')==without_sources(out/'equal-groups/settings.xml')
beam=openmc.Settings.from_xml(out/'beam-weighted/settings.xml')
equal=openmc.Settings.from_xml(out/'equal-groups/settings.xml')
assert len(beam.source)==37 and len(equal.source)==2
assert abs(sum(source.strength for source in beam.source)-1)<1e-14
assert abs(sum(source.strength for source in equal.source)-1)<1e-14
assert beam.source[0].strength==equal.source[0].strength==.01
np.testing.assert_array_equal(beam.source[0].energy.x,equal.source[0].energy.x)
np.testing.assert_array_equal(beam.source[0].energy.p,equal.source[0].energy.p)
np.testing.assert_array_equal(equal.source[1].energy.p,np.ones(70))
source_templates=[]
for case in ['beam-weighted','equal-groups']:
 tree=etree.parse(out/case/'settings.xml',etree.XMLParser(remove_blank_text=True))
 for source in tree.findall('source'):
  source=deepcopy(source);source.remove(source.find('energy'));source.set('strength','1')
  source_templates.append(etree.tostring(source,method='c14n'))
assert len(set(source_templates))==1
rows=[]
for case,record in [(row['case'],row) for row in control['runs']]+[('air-isolated',isolated)]:
 with openmc.StatePoint(out/case/'statepoint.30.h5',autolink=False) as state:
  assert state.seed==1 and state.n_particles==2000 and state.n_batches==30 and int(state.n_realizations)==30
  track=next(t for t in state.tallies.values() if t.estimator=='tracklength' and 'scatter' in t.scores)
  analog=next(t for t in state.tallies.values() if t.estimator=='analog' and t.scores==['scatter'] and any(isinstance(f,openmc.LegendreFilter) for f in t.filters))
  track_values=track.get_values(scores=['scatter'],filters=[openmc.MaterialFilter],filter_bins=[(4,)],value='sum').reshape(70)
  analog_values=analog.get_values(filters=[openmc.MaterialFilter],filter_bins=[(4,)],value='sum').reshape(70,70).sum(axis=1)
  air=next(entry for entry in record['libraryBalance']['materials'] if entry['material']=='air_4')
  zeros=np.flatnonzero(analog_values==0)
  assert sorted((69-zeros).tolist())==air['failedIncomingGroups']
  assert np.all(track_values>0)
  rows.append(dict(case=case,realizations=30,failedNativeGroups=air['failedIncomingGroups'],
                   tracklengthScatteringSumsAscending=track_values.tolist(),
                   analogScatteringSumsAscending=analog_values.tolist()))
assert len(rows[0]['failedNativeGroups'])==len(rows[1]['failedNativeGroups'])==24
assert not rows[2]['failedNativeGroups']
assert isolated['libraryBalance']['passed']

candidate=out/'candidate-mgxs.h5'
if not candidate.exists():
 library=openmc.MGXSLibrary.from_hdf5(old)
 new_air=openmc.MGXSLibrary.from_hdf5(out/'air-isolated/mgxs.h5').xsdatas[0]
 merged=openmc.MGXSLibrary(library.energy_groups)
 for data in library.xsdatas:merged.add_xsdata(new_air if data.name=='air_4' else data)
 merged.export_to_hdf5(candidate)
with h5py.File(old) as original,h5py.File(candidate) as merged,h5py.File(out/'air-isolated/mgxs.h5') as air:
 assert set(original)==set(merged)
 for key in original:
  same_group(air[key] if key=='air_4' else original[key],merged[key])
 for key in original.attrs:np.testing.assert_array_equal(original.attrs[key],merged.attrs[key])
balance=require_balanced_library(candidate)
assert sha(old)==old_digest
inputs=[Path(__file__),out/'run-clean.py',out/'campaign.recovered.json',out/'air-isolated.json',candidate,old,
        root/'scientific/reactor-engineering/steel_multigroup_balance.py']
result=dict(status='passed',qualified=False,appIntegrationAllowed=False,originalLibraryUnchanged=True,
            beamWeightedLibraryDatasetsExactlyReproduced=True,rawAirScattering=rows,candidateBalance=balance,
            candidateScope='Entire isolated-air dataset; six original material datasets unchanged. Spectral applicability and numerical convergence remain open.',
            inputSHA256={str(p):sha(p) for p in inputs})
(out/'audit.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
print(json.dumps(dict(status='passed',emptyAirRows=[len(row['failedNativeGroups']) for row in rows],candidateBalanced=balance['passed'])))

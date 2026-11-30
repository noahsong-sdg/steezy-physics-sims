from pathlib import Path
import hashlib,json,sys
import h5py
import numpy as np
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_region_diagnostic import audit_rows
out=Path(__file__).resolve().parent
base=root/'output/graduate-steel-full-energy-20261129'
run=out/'replay'
record=json.loads((out/'replay.json').read_text())
assert record['exitCode']==0 and record['sourceRestored']
for name,digest in record['sha256'].items():
 assert hashlib.sha256((root/name).read_bytes()).hexdigest()==digest,name
for p in base.glob('*.xml'):
 assert p.read_bytes()==(run/p.name).read_bytes(),p.name
result=audit_rows((out/'replay.log').read_text())
comparisons=[]
for filename in ['weight_windows.h5','statepoint.forward.20.h5','statepoint.20.h5']:
 with h5py.File(base/filename) as a,h5py.File(run/filename) as b:
  paths=[]
  def select(name,obj):
   if isinstance(obj,h5py.Dataset) and (filename=='weight_windows.h5' or name.endswith('/results')):
    paths.append(name)
  a.visititems(select)
  assert paths
  for name in paths:
   assert np.array_equal(a[name][()],b[name][()]),(filename,name)
   comparisons.append(dict(file=filename,dataset=name,exact=True))
result.update(status='passed',arrayComparisons=comparisons,
 scope='Detector-region eligibility and unchanged numerical transport arrays only; no CE precision acceptance.')
result['transportSHA256']={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for directory in [base,run] for p in directory.glob('*.h5')}
result['sha256']={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in [Path(__file__),root/'scientific/reactor-engineering/steel_region_diagnostic.py',out/'replay.json',out/'instrumentation.json',out/'instrumentation.patch']}
(out/'evidence-audit.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))

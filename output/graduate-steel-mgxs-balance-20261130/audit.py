from pathlib import Path
import hashlib
import json
import math
import sys
import numpy as np
import openmc
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'scientific/reactor-engineering'))
from steel_multigroup_balance import library_balance, require_balanced_library
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
path=root/'output/physics-validation-continuation/fng-cadis-pilot-v5/mgxs.h5'
before=sha(path)
pilot=root/'output/graduate-steel-full-energy-20261129/pilot.json'
assert before==json.loads(pilot.read_text())['inputSHA256'][str(path)]
result=library_balance(path)
lib=openmc.MGXSLibrary.from_hdf5(path)
failed=[]
for data,entry in zip(lib.xsdatas,result['materials']):
 total=data.total[0];absorption=data.absorption[0]
 production=data.scatter_matrix[0][:,:,0];mult=data.multiplicity_matrix[0]
 independent=[math.fsum(float(s)/float(m) for s,m in zip(row,multiplicities) if m>0)
              for row,multiplicities in zip(production,mult)]
 np.testing.assert_allclose(independent,entry['scatteringRemoval'],rtol=1e-14,atol=0)
 expected=[i for i,value in enumerate(independent) if abs(value+absorption[i]-total[i])/total[i]>entry['limit']]
 assert expected==entry['failedIncomingGroups']
 for i in expected:
  low,high=lib.energy_groups.group_edges[len(total)-1-i:len(total)+1-i]
  failed.append(dict(material=data.name,nativeIncomingGroupIndex=i,energyBoundsEv=[float(low),float(high)],
                     totalPerCm=float(total[i]),absorptionPerCm=float(absorption[i]),
                     scatteringRemovalPerCm=float(independent[i]),positiveProductionEntries=int(np.count_nonzero(production[i]>0))))
assert len(failed)==24 and {row['material'] for row in failed}=={'air_4'}
assert all(row['positiveProductionEntries']==0 for row in failed)
try:require_balanced_library(path)
except ValueError as error: rejection=str(error)
else:raise AssertionError('Incomplete retained library was admitted.')
assert sha(path)==before
native=Path('/Users/noahs/Developer/SALAMANDER/cardinal/contrib/openmc')
inputs=[Path(__file__),path,pilot,root/'scientific/reactor-engineering/steel_multigroup_balance.py',
        native/'src/scattdata.cpp',native/'src/random_ray/flat_source_domain.cpp',
        native/'openmc/mgxs/library.py']
record=dict(status='passed',libraryAccepted=False,appIntegrationAllowed=False,libraryBalance=result,
            failedGroups=failed,guardRejection=rejection,inputSHA256={str(p):sha(p) for p in inputs})
(Path(__file__).parent/'audit.json').write_text(json.dumps(record,indent=2,allow_nan=False)+'\n')
print(json.dumps(dict(status=record['status'],libraryAccepted=False,failedGroups=len(failed),guardRejection=rejection)))

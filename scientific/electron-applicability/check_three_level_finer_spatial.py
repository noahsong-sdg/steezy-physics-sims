"""Declared 256/512-cell study of all nine retained spatial failures."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from check_three_level_native import native
from check_three_level_spatial import split_initial, spatial_difference, fractions


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__=='__main__':
    executable,baseline_path,baseline_raw,compatibility_path,output,raw=map(Path,sys.argv[1:])
    performance_path=compatibility_path.with_name('jacobian-paired-summary.json')
    storage_path=compatibility_path.with_name('compact-paired-summary.json')
    performance=json.loads(performance_path.read_text())
    storage=json.loads(storage_path.read_text())
    if performance['callCount']!=56 or performance['passingCalls']!=56 or storage['callCount']!=28 or storage['passingCalls']!=28:
        raise ValueError('Require complete Jacobian performance and storage comparisons')
    baseline=json.loads(baseline_path.read_text())
    compatibility=json.loads(compatibility_path.read_text())
    if baseline['caseCount']!=9 or baseline['passingCases']!=0 or len(baseline['calls'])!=36:
        raise ValueError('Require complete retained spatial study')
    cases=[r for r in baseline['cases'] if not r['passed']]
    if len(cases)!=9 or compatibility['callCount']!=208 or compatibility['passingCalls']!=208:
        raise ValueError('Require all nine failures and complete mesh compatibility')
    if compatibility['baselineSHA256'].get(baseline_path.name)!=digest(baseline_path):
        raise ValueError('Compatibility campaign used a different spatial baseline')
    required_sources={'three_level_transfer.rs','three_level_jacobian.rs','slab_tangent.rs','slab_direct.rs','two_level_transfer.rs','slab_escape.rs','slab_mesh.rs'}
    if set(compatibility['sourceSHA256'])!=required_sources:
        raise ValueError('Incomplete compatible source identities')
    if digest(executable)!=compatibility['executableSHA256']:
        raise ValueError('Different compatibility executable')
    if digest(baseline_raw/'manifest.json')!=baseline['rawManifestSHA256']:
        raise ValueError('Changed retained manifest')
    for name,want in json.loads((baseline_raw/'manifest.json').read_text()).items():
        if digest(baseline_raw/name)!=want:raise ValueError(f'Changed raw artifact: {name}')
    source_names=('three_level_transfer.rs','three_level_jacobian.rs','slab_tangent.rs','slab_direct.rs','slab_mesh.rs','slab_escape.rs','two_level_transfer.rs','check_three_level_native.py','check_three_level_spatial.py','check_three_level_finer_spatial.py')
    source_hashes={name:digest(Path(__file__).with_name(name)) for name in source_names}
    for name,want in compatibility['sourceSHA256'].items():
        if digest(Path(__file__).with_name(name))!=want:
            raise ValueError(f'Current solver differs from compatible source: {name}')
    raw.mkdir(exist_ok=False)
    calls=[];rows=[]
    def run(tau,theta,q,cells,initial,angles=64,frequencies=128):
        payload,result,row,state=native(executable.resolve(),tau,theta,q,initial,cells=cells,angles=angles,frequencies=frequencies)
        row.update(cells=cells,angles=angles,frequencies=frequencies)
        name=f'{tau}-{theta}-{q}-{cells}-{angles}-{frequencies}'
        for suffix,text in [('in',payload),('csv',result.stdout),('time.txt',result.stderr)]:
            (raw/f'{name}.{suffix}').write_text(text)
        calls.append(row)
        with (raw/'calls.jsonl').open('a') as stream:stream.write(json.dumps(row)+'\n')
        print(json.dumps(row),flush=True)
        return row,state
    for case in cases:
        tau,theta,q=(case[k] for k in ('tau','theta','q'))
        old=next(c for c in baseline['calls'] if (c['tau'],c['theta'],c['q'],c['cells'],c['angles'],c['frequencies'])==(tau,theta,q,128,64,128))
        if not old['passed']:raise ValueError('Unbalanced initial state')
        state=np.loadtxt(baseline_raw/f'{tau}-{theta}-{q}-128-64-128.csv',delimiter=',',skiprows=3)
        previous=(old,state);solutions={128:previous}
        row=dict(tau=tau,theta=theta,q=q,passed=False,initialInventoryErrors=[])
        for cells in (256,512):
            initial,error=split_initial(tau,previous[1]);row['initialInventoryErrors'].append(error)
            diagnostic,state=run(tau,theta,q,cells,initial)
            if not diagnostic['passed']:break
            if not np.allclose(state[:,1],fractions(tau,cells),rtol=0,atol=1e-12):raise ValueError('Changed physical mesh')
            previous=(diagnostic,state);solutions[cells]=previous
        if 512 in solutions:
            row['coarseSpatial']=spatial_difference(solutions[128],solutions[256])
            row['spatial']=spatial_difference(solutions[256],solutions[512])
            checks=[]
            for angles,frequencies in ((128,128),(64,256)):
                diagnostic,state=run(tau,theta,q,512,solutions[512][1][:,5:7].ravel(),angles,frequencies)
                check=dict(angles=angles,frequencies=frequencies,passed=False)
                if diagnostic['passed']:
                    population=float(np.max(abs(state[:,2:5]-solutions[512][1][:,2:5])))
                    power=abs(diagnostic['escaped']/solutions[512][0]['escaped']-1)
                    check.update(populationChange=population,escapedPowerChange=power,passed=population<=1e-6 and power<=1e-5)
                checks.append(check)
            row.update(quadrature=checks,passed=row['spatial']['passed'] and all(c['passed'] for c in checks))
        rows.append(row)
    for name,want in source_hashes.items():
        if digest(Path(__file__).with_name(name))!=want:raise ValueError(f'Source changed: {name}')
    (raw/'manifest.json').write_text(json.dumps({p.name:digest(p) for p in sorted(raw.iterdir())},indent=2)+'\n')
    summary=dict(caseCount=len(rows),passingCases=sum(r['passed'] for r in rows),cases=rows,calls=calls,
                 sourceSHA256=source_hashes,baselineSHA256=digest(baseline_path),compatibilitySHA256=digest(compatibility_path),
                 executableSHA256=digest(executable),rawManifestSHA256=digest(raw/'manifest.json'),
                 performanceSHA256=digest(performance_path),storageSHA256=digest(storage_path),
                 physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==9 and all(r['passed'] for r in rows) else 1)

"""Conservative nested-mesh study after independent and coupled-quadrature checks."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from check_three_level_native import native


def fractions(tau,cells):
    edge=np.expm1(np.linspace(0,1,cells//2+1)*np.log1p(tau/2))/tau
    half=np.diff(edge)
    return np.r_[half,half[::-1]]


def split_initial(tau,state):
    n=len(state)
    if state.shape!=(n,7) or n not in (8,16,32,64,128,256,512,1024):
        raise ValueError('Require a declared coarse mesh')
    fine_widths=fractions(tau,2*n)
    if not np.allclose(fine_widths.reshape(n,2).sum(axis=1),state[:,1],rtol=0,atol=1e-12):
        raise ValueError('Meshes are not nested')
    initial=np.repeat(state[:,5:7],2,axis=0).ravel()
    p=np.repeat(state[:,2:5],2,axis=0)
    inventory_error=float(max(abs(fine_widths@p-state[:,1]@state[:,2:5])))
    if inventory_error>1e-12:
        raise ValueError('Split changes level inventory')
    return initial,inventory_error


def spatial_difference(coarse,fine):
    d,p=coarse;other_d,other_p=fine
    mean=abs(p[:,1]@p[:,2:5]-other_p[:,1]@other_p[:,2:5])
    local=other_p[:,1]@abs(other_p[:,2:5]-np.repeat(p[:,2:5],2,axis=0))
    power=abs(other_d['escaped']/d['escaped']-1)
    return dict(meanPopulationChange=mean.tolist(),volumeL1PopulationChange=local.tolist(),escapedPowerChange=power,
                passed=bool(max(mean)<=1e-4 and max(local)<=1e-4 and power<=1e-3))


if __name__=='__main__':
    executable,baseline_path,baseline_raw,quadrature_path,quadrature_raw,output,raw=map(Path,sys.argv[1:])
    executable=executable.resolve()
    digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    baseline=json.loads(baseline_path.read_text());quad=json.loads(quadrature_path.read_text())
    if baseline['caseCount']!=16 or baseline['passingRequestedCases']!=16 or baseline['passingSteps']!=108 or quad['caseCount']!=16 or quad['passingCases']!=16 or quad['passingCalls']!=48:
        raise ValueError('Require complete baseline and coupled quadrature')
    if digest(baseline_path)!=quad['baselineSummarySHA256']:
        raise ValueError('Baseline identity mismatch')
    for summary,directory in ((baseline,baseline_raw),(quad,quadrature_raw)):
        if digest(directory/'manifest.json')!=summary['rawManifestSHA256']:
            raise ValueError('Prior manifest changed')
        for name,expected in json.loads((directory/'manifest.json').read_text()).items():
            if digest(directory/name)!=expected:
                raise ValueError(f'Prior raw artifact changed: {name}')
        for name,expected in summary['sourceSHA256'].items():
            if digest(directory/name)!=expected:
                raise ValueError(f'Archived source changed: {name}')
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh raw directory')
    # The old command path must keep all retained outputs before new calculations.
    compatibility=[]
    for previous in baseline['steps']:
        name=f"{previous['tau']}-{previous['theta']}-{previous['q']}"
        payload=(baseline_raw/f'{name}.in').read_bytes()
        result=subprocess.run([str(executable)],input=payload,capture_output=True)
        (raw/f'compatibility-{name}.csv').write_bytes(result.stdout)
        (raw/f'compatibility-{name}.stderr').write_bytes(result.stderr)
        same=result.returncode==0 and result.stdout==(baseline_raw/f'{name}.csv').read_bytes()
        compatibility.append(dict(name=name,byteIdentical=same))
        print(json.dumps(compatibility[-1]),flush=True)
    compatibility_summary=dict(caseCount=len(compatibility),byteIdenticalCases=sum(r['byteIdentical'] for r in compatibility),cases=compatibility)
    output.with_name('spatial-compatibility-summary.json').write_text(json.dumps(compatibility_summary,indent=2)+'\n')
    if len(compatibility)!=108 or not all(r['byteIdentical'] for r in compatibility):
        raise ValueError('Legacy native outputs changed; spatial campaign not started')
    rows=[];calls=[]
    def run(tau,theta,q,cells,initial,angles=64,frequencies=128):
        payload,result,row,state=native(executable,tau,theta,q,initial,cells=cells,angles=angles,frequencies=frequencies)
        row.update(cells=cells,angles=angles,frequencies=frequencies)
        name=f'{tau}-{theta}-{q}-{cells}-{angles}-{frequencies}'
        (raw/f'{name}.in').write_text(payload)
        (raw/f'{name}.csv').write_text(result.stdout)
        (raw/f'{name}.time.txt').write_text(result.stderr)
        calls.append(row)
        with (raw/'calls.jsonl').open('a') as stream:
            stream.write(json.dumps(row)+'\n')
        print(json.dumps(row),flush=True)
        return row,state
    for case in baseline['cases']:
        tau,theta,q=(case[k] for k in ('tau','theta','q'))
        original=np.loadtxt(baseline_raw/f'{tau}-{theta}-{q}.csv',delimiter=',',skiprows=3)
        previous=(case,original);solutions={8:previous};initialization=[]
        row=dict(tau=tau,theta=theta,q=q,passed=False)
        for cells in (16,32):
            initial,error=split_initial(tau,previous[1]);initialization.append(error)
            diagnostic,state=run(tau,theta,q,cells,initial)
            if not diagnostic['passed']:
                break
            if not np.allclose(state[:,1],fractions(tau,cells),rtol=0,atol=1e-12):
                raise ValueError('Native mesh differs from initialization mesh')
            previous=(diagnostic,state);solutions[cells]=previous
        row['initialInventoryErrors']=initialization
        if 32 in solutions:
            row['coarseSpatial']=spatial_difference(solutions[8],solutions[16])
            row['spatial']=spatial_difference(solutions[16],solutions[32])
            checks=[]
            for angles,frequencies in ((128,128),(64,256)):
                diagnostic,state=run(tau,theta,q,32,solutions[32][1][:,5:7].ravel(),angles,frequencies)
                check=dict(angles=angles,frequencies=frequencies,passed=False)
                if diagnostic['passed']:
                    change=float(np.max(abs(state[:,2:5]-solutions[32][1][:,2:5])))
                    power=abs(diagnostic['escaped']/solutions[32][0]['escaped']-1)
                    check.update(populationChange=change,escapedPowerChange=power,passed=change<=1e-6 and power<=1e-5)
                checks.append(check)
            row.update(quadrature=checks,passed=row['spatial']['passed'] and all(c['passed'] for c in checks))
        rows.append(row)
    manifest={p.name:digest(p) for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    sources=('check_three_level_spatial.py','check_three_level_native.py','three_level_transfer.rs','two_level_transfer.rs','slab_escape.rs','slab_mesh.rs')
    summary=dict(caseCount=len(rows),passingCases=sum(r['passed'] for r in rows),cases=rows,calls=calls,compatibility=compatibility_summary,
                 baselineSHA256=digest(baseline_path),quadratureSHA256=digest(quadrature_path),executableSHA256=digest(executable),
                 rawManifestSHA256=digest(raw/'manifest.json'),sourceSHA256={name:digest(Path(__file__).with_name(name)) for name in sources},
                 physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==16 and all(r['passed'] for r in rows) else 1)

"""Native angular-sweep comparison at retained three-level populations."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import numpy as np


def probe(executable,depths,source,angles,frequencies):
    payload=f'{angles} {frequencies}\n'+''.join(f'{d:.17g} {s:.17g}\n' for d,s in zip(depths,source))
    result=subprocess.run([str(executable)],input=payload,text=True,capture_output=True,check=True)
    lines=result.stdout.splitlines()
    boundary=np.array(list(map(float,lines[1].split(','))))
    intensity=np.array([float(line.split(',')[1]) for line in lines[3:]])
    if intensity.shape!=(8,) or boundary.shape!=(2,) or not np.isfinite(np.r_[boundary,intensity]).all():
        raise ValueError('Invalid formal probe result')
    return payload,result.stdout,boundary,intensity


def campaign(executable,reference,output,raw,settings):
    executable=executable.resolve()
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh raw directory')
    rows=[];reference_hashes={}
    for theta in (1.,5.):
        for q in (.001,.1):
            for tau in (.01,1.,1000.,100000.):
                path=reference/f'case-{tau}-{theta}-{q}.json'
                reference_hashes[path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
                case=json.loads(path.read_text())
                if not case['passed']:
                    raise ValueError('Reference case is not accepted')
                for line in case['lines']:
                    depth=line['depth']*np.array(case['physicalFractions'])*line['opacity']
                    source=np.array(line['source'])
                    gap=[0.,1.,3.][line['upper']]-[0.,1.,3.][line['lower']]
                    rate={(1,0):1.,(2,0):.2,(2,1):.8}[line['upper'],line['lower']]
                    ratio=[1.,3.,5.][line['upper']]/[1.,3.,5.][line['lower']]
                    factor=gap*rate*ratio/line['depth']
                    expected_boundary=np.array([line['leftPower'],line['rightPower']])/factor
                    results=[]
                    for angles,frequencies in settings:
                        payload,stdout,boundary,intensity=probe(executable,depth,source,angles,frequencies)
                        name=f"{tau}-{theta}-{q}-{line['upper']}-{line['lower']}-{angles}-{frequencies}"
                        (raw/f'{name}.in').write_text(payload)
                        (raw/f'{name}.csv').write_text(stdout)
                        intensity_error=float(max(abs(intensity-np.array(line['intensity'])))/max(source))
                        boundary_error=float(max(abs(boundary/expected_boundary-1)))
                        if results:
                            refinement_intensity=float(max(abs(intensity-results[0][1]))/max(source))
                            refinement_boundary=float(max(abs(boundary/results[0][0]-1)))
                        else:
                            refinement_intensity=refinement_boundary=0.
                        row=dict(tau=tau,theta=theta,q=q,upper=line['upper'],lower=line['lower'],angles=angles,frequencies=frequencies,
                                 intensityError=intensity_error,boundaryError=boundary_error,refinementIntensity=refinement_intensity,refinementBoundary=refinement_boundary,
                                 passed=max(intensity_error,boundary_error,refinement_intensity,refinement_boundary)<=1e-6)
                        rows.append(row);results.append((boundary,intensity))
    digest=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
    manifest={p.name:digest(p) for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    summary=dict(callCount=len(rows),passingCalls=sum(r['passed'] for r in rows),cases=rows,referenceSHA256=reference_hashes,
                 rawManifestSHA256=digest(raw/'manifest.json'),executableSHA256=digest(executable),
                 sourceSHA256={name:digest(Path(__file__).with_name(name)) for name in ('check_three_level_formal.py','slab_formal_probe.rs','two_level_transfer.rs','slab_escape.rs','slab_mesh.rs')},
                 nativePopulationSolveEstablished=False,spatialResolutionEstablished=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps({k:v for k,v in summary.items() if k not in ('cases','referenceSHA256','sourceSHA256')}))
    return len(rows)==144 and all(r['passed'] for r in rows)


if __name__=='__main__':
    executable,reference,output,raw=map(Path,sys.argv[1:5])
    profile=sys.argv[5] if len(sys.argv)==6 else 'initial'
    settings={'initial':((32,128),(16,128),(32,64)),
              'fine':((64,256),(32,256),(64,128)),
              'high':((128,256),(64,256),(128,128))}[profile]
    sys.exit(0 if campaign(executable,reference,output,raw,settings) else 1)

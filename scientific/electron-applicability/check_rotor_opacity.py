"""Apply the public resonance screen to declared uniform rotor columns."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy.constants import Boltzmann, atomic_mass

from check_lithium_opacity import native, COMPONENTS


def column(pressure, temperature, path, heavy_fraction, ground_fraction):
    values = np.array([pressure, temperature, path, heavy_fraction, ground_fraction])
    if not np.all(np.isfinite(values)) or min(pressure,temperature,path) <= 0 or not 0 <= heavy_fraction <= 1 or not 0 <= ground_fraction <= 1:
        raise ValueError('Require positive pressure, temperature, path, and physical fractions.')
    return pressure/(Boltzmann*temperature)*path*heavy_fraction*ground_fraction


def classify(lower, upper):
    if not np.isfinite(lower) or not np.isfinite(upper) or lower < 0 or upper < lower:
        raise ValueError('Require ordered finite opacity bounds.')
    if upper <= 0.1:
        return 'within-doublet-bound'
    if lower > 0.1:
        return 'excluded-by-component'
    return 'needs-profile-overlap'


def campaign(inputs, executable):
    config=json.loads(inputs.read_text())
    source=Path(config['source'])
    if hashlib.sha256(source.read_bytes()).hexdigest() != config['sourceSHA256']:
        raise ValueError('Stale default-input snapshot.')
    temperatures=[config['gasK'],1000.,3000.]
    if len(set(temperatures)) != 3:
        raise ValueError('Duplicate temperature controls require a new protocol.')
    paths={'diameter':2*config['radiusM'],'axial':config['lengthM']}
    volume=np.pi*config['radiusM']**2*config['lengthM']
    rows=[]
    for temperature in temperatures:
        sigmas=[native(executable,a,2,upper,wave,temperature,config['heavyMassU']*atomic_mass)['sigma0_m2'] for wave,upper,a in COMPONENTS]
        for multiplier in (0.01,1.,100.):
            pressure=config['pressurePa']*multiplier
            # Reconstruct the existing neutral inventory before dividing by volume.
            inventory=pressure*volume/(Boltzmann*temperature)
            for name,path in paths.items():
                for ground in (1.,1e-3,1e-6):
                    value=column(pressure,temperature,path,config['heavyFraction'],ground)
                    reconstructed=inventory/volume*config['heavyFraction']*ground*path
                    error=abs(value/reconstructed-1)
                    lower=value*max(sigmas)
                    upper=value*sum(sigmas)
                    rows.append(dict(temperatureK=temperature,pressureMultiplier=multiplier,groundFraction=ground,
                                     path=name,pathM=path,heavyGroundColumnM2Inverse=value,
                                     peakOpacityLowerBound=lower,peakOpacityUpperBound=upper,
                                     classification=classify(lower,upper),columnRelativeError=error))
    thresholds=[]
    sigma_sum=sum(native(executable,a,2,upper,wave,config['gasK'],config['heavyMassU']*atomic_mass)['sigma0_m2'] for wave,upper,a in COMPONENTS)
    for name,path in paths.items():
        all_ground=column(config['pressurePa'],config['gasK'],path,config['heavyFraction'],1.)
        thresholds.append(dict(path=name,groundFractionForConservativePoint1=0.1/(all_ground*sigma_sum)))
    return dict(passed=len(rows)==54 and all(row['columnRelativeError'] <= 1e-12 for row in rows),
                cases=rows,defaultGroundFractionThresholds=thresholds,
                counts={label:sum(r['classification']==label for r in rows) for label in ['within-doublet-bound','excluded-by-component','needs-profile-overlap']},
                interpretation='Conditional uniform heavy-neutral resonance screen; no measured column or escaping-power prediction.',
                inputsSHA256=hashlib.sha256(inputs.read_bytes()).hexdigest(),
                scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                executableSHA256=hashlib.sha256(executable.read_bytes()).hexdigest(),
                physicalDeviceValidation=False,appIntegrationAllowed=False)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('inputs',type=Path)
    parser.add_argument('executable',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    result=campaign(args.inputs,args.executable.resolve())
    cases=result.pop('cases')
    csv_path=args.output.with_suffix('.csv')
    with csv_path.open('w',newline='') as stream:
        writer=csv.DictWriter(stream,fieldnames=list(cases[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(cases)
    result['caseCount']=len(cases)
    result['casesCSV']=csv_path.name
    result['casesSHA256']=hashlib.sha256(csv_path.read_bytes()).hexdigest()
    args.output.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(dict(passed=result['passed'],cases=len(cases),counts=result['counts'],thresholds=result['defaultGroundFractionThresholds']),indent=2))
    raise SystemExit(0 if result['passed'] else 1)

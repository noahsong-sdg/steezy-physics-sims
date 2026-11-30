"""Independent fixed-source escape references and separate quadrature refinements."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import warnings

import numpy as np
from scipy.integrate import quad, IntegrationWarning
from scipy.special import expn, erfc

TAUS=(0.,1e-8,1e-6,1e-4,.01,.1,1.,10.,100.,1e4,1e6)


def native(executable,tau,angles,frequencies,profile):
    result=subprocess.run([str(executable)],input=f'{tau:.17e} {angles} {frequencies} {profile}\n',text=True,capture_output=True,check=True)
    return tuple(map(float,result.stdout.splitlines()[1].split(',')))


def angular_reference(tau):
    if tau==0:
        return 1.
    if tau>=1e-4:
        return float((.5-expn(3,tau))/tau)
    result,error=quad(lambda mu:-np.expm1(-tau/mu)*mu/tau,0,1,epsabs=1e-10,epsrel=1e-10,limit=150)
    if error>1e-9:
        raise ValueError('Angular reference did not resolve its error budget.')
    return result


def reference(tau,profile):
    if profile=='grey':
        return angular_reference(tau)
    if tau==0:
        return 1.
    def integrand(x):
        line=np.exp(-x*x)
        return 2*line/np.sqrt(np.pi)*angular_reference(tau*line)
    result,error=quad(integrand,0,np.inf,epsabs=1e-10,epsrel=1e-10,limit=150)
    if error>1e-9:
        raise ValueError('Frequency reference did not resolve its error budget.')
    return result


def campaign(executable):
    rows=[]
    with warnings.catch_warnings():
        warnings.simplefilter('error',IntegrationWarning)
        for profile in ('grey','gaussian'):
            previous=1.
            for tau in TAUS:
                values={(a,f):native(executable,tau,a,f,profile) for a,f in [(64,384),(128,384),(256,96),(256,192),(256,384)]}
                beta,absorbed=values[256,384]
                expected=reference(tau,profile)
                angle_error=abs(beta-values[128,384][0])
                frequency_error=abs(beta-values[256,192][0])
                row=dict(profile=profile,tau=tau,escape=beta,absorbed=absorbed,reference=expected,
                         referenceError=abs(beta-expected),angularRefinementError=angle_error,frequencyRefinementError=frequency_error,
                         angular64=values[64,384][0],angular128=values[128,384][0],frequency96=values[256,96][0],frequency192=values[256,192][0])
                row['passed']=bool(abs(beta-expected)<=1e-6 and angle_error<=1e-6 and frequency_error<=1e-6
                                   and -1e-12<=beta<=1+1e-12 and beta<=previous+1e-12 and abs(beta+absorbed-1)<=1e-12)
                previous=beta
                rows.append(row)
    return rows


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    executable=args.executable.resolve()
    rows=campaign(executable)
    csv_path=args.output.with_suffix('.csv')
    with csv_path.open('w',newline='') as stream:
        writer=csv.DictWriter(stream,fieldnames=list(rows[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    summary=dict(passed=all(row['passed'] for row in rows),caseCount=len(rows),
                 maximumErrors={key:max(row[key] for row in rows) for key in ['referenceError','angularRefinementError','frequencyRefinementError']},
                 omittedGaussianSourceMass=float(erfc(12)),
                 casesCSV=csv_path.name,casesSHA256=hashlib.sha256(csv_path.read_bytes()).hexdigest(),
                 executableSHA256=hashlib.sha256(executable.read_bytes()).hexdigest(),
                 scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                 physicalDeviceValidation=False,appIntegrationAllowed=False)
    args.output.write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary,indent=2))
    raise SystemExit(0 if summary['passed'] else 1)

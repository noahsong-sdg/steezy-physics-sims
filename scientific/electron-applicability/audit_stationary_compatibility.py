"""Check the restricted stationary map with independent adaptive quadrature."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
from scipy.integrate import quad
from scipy.optimize import brentq

ROOT=Path(__file__).resolve().parents[2]
HEADER='current_multiplier,sigma_s_m,rate_factor,mass_u,edge_ratio,intervals,upper_ev,branch,te_ev,rate_m3_s,lifetime_s,ion_fraction_ceiling,ohmic_w,cost_ev,number_residual,energy_residual'.split(',')
LEVELS=((512,2000),(1024,1000),(1024,2000))
CASES=set(itertools.product((1.,64.),(.5,1.,2.),(.5,1.,2.),(6.,7.),(.001,.01,.1,.3,1.)))
E=1.602176634e-19
U=1.66053906892e-27
ME=9.1093837139e-31
N0=10/(1.380649e-23*500)
V=math.pi*.12**2*.8
I0=2*((.0759*6+.9241*7)*U*.12**2/2)*8500*N0*V/(.5*(.12**2-.036**2)/2)


def sha(path):
    digest=hashlib.sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda:stream.read(1024*1024),b''):
            digest.update(block)
    return digest.hexdigest()


def load(path):
    rows={}
    expected={(*case,*level) for case,level in itertools.product(CASES,LEVELS)}
    with Path(path).open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER:
            raise ValueError('Stale stationary schema.')
        for raw in reader:
            if None in raw or any(v is None for v in raw.values()):
                raise ValueError('Invalid row width.')
            key=tuple(float(raw[k]) for k in HEADER[:7])
            if key not in expected or key in rows:
                raise ValueError('Unexpected or duplicate stationary case.')
            if raw['branch']=='unbracketed':
                if any(raw[k]!='' for k in HEADER[8:]):
                    raise ValueError('An unavailable branch has numerical results.')
                row=None
            elif raw['branch']=='bracketed':
                row={k:float(raw[k]) for k in HEADER[8:]}
                if any(not math.isfinite(v) or v<0 for v in row.values()):
                    raise ValueError('Invalid stationary values.')
                if not .5<=row['te_ev']<=20 or not 0<row['ion_fraction_ceiling']<1:
                    raise ValueError('Invalid stationary domain.')
            else:
                raise ValueError('Unknown branch state.')
            rows[key]=row
    if set(rows)!=expected:
        raise ValueError('Incomplete stationary study.')
    return rows


def rate(te):
    # Independently evaluate the published 2s fit and an infinite thermal tail.
    def integrand(x):
        energy=5.393+te*x
        u=energy/5.393
        sigma=(251*(1-1/u)-121*(1-1/u)**2+11.1*math.log(u)-157*math.log(u)/u)/energy*1e-20
        return sigma*energy*math.exp(-x)*te
    integral=quad(lambda x:integrand(x)/1e-20,0,math.inf,epsabs=1e-10,epsrel=1e-11)[0]*1e-20
    return math.sqrt(8*E/(math.pi*ME))/te**1.5*math.exp(-5.393/te)*integral


def independent(case):
    m,sigma,factor,mass,h=case
    def residual(te):
        return math.log(N0*factor*rate(te)/(2*h*math.sqrt(E*te/(mass*U))/.8))
    if residual(.5)*residual(20)>0:
        return None
    te=brentq(residual,.5,20,xtol=1e-13,rtol=1e-13)
    k=factor*rate(te)
    frequency=N0*k
    cost=5.391719+2*te+.5*te*math.log(mass*U/(2*math.pi*ME))
    power=(m*I0)**2*math.log(1/.3)/(2*math.pi*.8*sigma)
    # Solve the power equation in fraction, independent of the Rust inverse form.
    scale=E*N0*V*frequency*cost
    f=brentq(lambda x:scale*x/(1-x)-power,0,1-1e-12,xtol=5e-324,rtol=1e-13)
    return dict(te_ev=te,rate_m3_s=k,lifetime_s=1/frequency,ion_fraction_ceiling=f,ohmic_w=power,cost_ev=cost)


def analyse(rows):
    comparisons=[]
    values=[]
    maximum_residual=0.
    for case in sorted(CASES):
        fine=rows[(*case,1024,2000)]
        reference=independent(case)
        levels=[rows[(*case,*level)] for level in LEVELS]
        if fine is None:
            if reference is not None or any(r is not None for r in levels):
                raise ValueError('Unstable or incorrect missing branch.')
            continue
        if reference is None or any(r is None for r in levels):
            raise ValueError('Missing stationary branch.')
        for name,other in [('intervals',levels[0]),('cutoff',levels[1]),('independent',reference)]:
            error=max(abs(other[k]/fine[k]-1) for k in reference)
            comparisons.append(dict(case=case,check=name,relative_error=error,passed=error<.001))
        for row in levels:
            maximum_residual=max(maximum_residual,row['number_residual'],row['energy_residual'])
        values.append(dict(case=case,**fine))
    if maximum_residual>=1e-9 or not all(c['passed'] for c in comparisons):
        raise ValueError('Stationary numerical acceptance failed.')
    return dict(status='STATIONARY_COMPATIBILITY_NUMERICAL_PASS',cases=len(CASES),rows=len(rows),
                bracketed_cases=len(values),unbracketed_cases=len(CASES)-len(values),
                comparisons=comparisons,maximum_balance_residual=maximum_residual,finest=values,
                qualified=False,app_integration_allowed=False)


def audit(folder):
    folder=Path(folder)
    receipt=json.loads((folder/'run.json').read_text())
    if receipt['status']!='RUN_COMPLETE':
        raise ValueError('Incomplete native execution.')
    for name,digest in receipt['sha256'].items():
        if sha(ROOT/name)!=digest:
            raise ValueError('Changed executed identity: '+name)
    result=analyse(load(folder/'results.csv'))
    result['sha256']={str(p.relative_to(ROOT)):sha(p) for p in (Path(__file__),folder/'run.json',folder/'results.csv')}
    return result


if __name__=='__main__':
    import sys
    folder=Path(sys.argv[1]).resolve()
    result=audit(folder)
    with (folder/'audit.json').open('x') as stream:
        json.dump(result,stream,indent=2);stream.write('\n')
    print(json.dumps({k:v for k,v in result.items() if k not in ('finest','comparisons','sha256')},indent=2))

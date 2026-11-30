"""Compare conditional Maxwellian excitation contributions without extrapolation."""
import json
from pathlib import Path
import sys
import re
import numpy as np
from scipy.constants import elementary_charge, electron_mass
from scipy.integrate import quad
from numpy.polynomial.legendre import leggauss
from audit_excitation_overlap import CHANNELS, digest, verified_ccc


def rate(table, temperature, lower, upper, *, logarithmic=False, order=64, adaptive=False):
    table = np.asarray(table)
    if (table.ndim!=2 or table.shape[1]!=2 or len(table)<2 or not np.isfinite(table).all()
            or np.any(table[:,0]<=0) or np.any(np.diff(table[:,0])<=0) or np.any(table[:,1]<0)
            or not np.isfinite([temperature,lower,upper]).all() or temperature<=0
            or not table[0,0]<=lower<upper<=table[-1,0]):
        raise ValueError('Require a positive temperature and an ordered nonnegative table covering the complete window.')
    edges = np.r_[lower,table[(table[:,0]>lower)&(table[:,0]<upper),0],upper]
    x = np.log(table[:,0]) if logarithmic else table[:,0]
    def integrand(energy):
        coordinate = np.log(energy) if logarithmic else energy
        return np.interp(coordinate,x,table[:,1])*energy*np.exp(-energy/temperature)
    if adaptive:
        integral = sum(quad(integrand,a,b,epsabs=1e-40,epsrel=1e-12)[0] for a,b in zip(edges[:-1],edges[1:]))
    else:
        nodes,weights = leggauss(order)
        integral = sum((b-a)/2*np.dot(weights,integrand((a+b)/2+(b-a)/2*nodes))
            for a,b in zip(edges[:-1],edges[1:]))
    return float(np.sqrt(8*elementary_charge/(np.pi*electron_mass))*temperature**-1.5*integral)


def close(a,b):
    return abs(a-b)<=max(1e-30,1e-9*max(abs(a),abs(b)))


if __name__ == '__main__':
    ccc,nifs,output,private = map(Path,sys.argv[1:])
    base = output.parent
    overlap = json.loads((base/'overlap-summary.json').read_text())
    if digest(ccc/'inventory.json')!=overlap['sourceSHA256']['ccc-inventory'] or digest(nifs/'manifest.json')!=overlap['sourceSHA256']['nifs-manifest']:
        raise ValueError('Changed overlap sources.')
    for name,expected in json.loads((nifs/'manifest.json').read_text()).items():
        if digest(nifs/name)!=expected: raise ValueError(f'Changed NIFS artifact: {name}')
    parsed = json.loads((nifs/'parsed.json').read_text())
    chunks = re.split(r'Data Number \d+\s*<br>',(nifs/'data.html').read_text())[1:]
    thresholds = {int(re.search(r'Record No=(\d+)',chunk)[1]):
        float(re.search(r'Transition Energy \(eV\) = ([\deE+.-]+)',chunk)[1]) for chunk in chunks}
    results = []; checks = []
    for channel,identifier in CHANNELS.items():
        original = verified_ccc(ccc,channel)
        for suffix in ('html','csv'):
            if digest(ccc/f'{channel}.{suffix}')!=overlap['sourceSHA256'][f'{channel}.{suffix}']:
                raise ValueError('Changed overlap CCC channel.')
        record = next(r for r in parsed if r['metadata']['recordNo']==identifier)
        meta = record['metadata']
        if not meta['strictlyIncreasing'] or not meta['transition'].startswith('Li{2s 2S --> '+channel+' ') or 'Schweinzer' not in meta['author']:
            raise ValueError('Changed NIFS state or attribution.')
        other = np.array(record['values'])[:,:2]; other[:,1]*=1e-4
        lower = max(original[0,0],other[0,0],thresholds[identifier])
        upper = min(original[-1,0],other[-1,0])
        for temperature in (.5,1.,2.,5.,10.,20.):
            result = dict(channel=channel,recordNo=identifier,temperatureEV=temperature,lowerEV=float(lower),upperEV=float(upper),methods=[])
            passed = True
            for logarithmic in (False,True):
                values = []
                for table in (original,other):
                    value = rate(table,temperature,lower,upper,logarithmic=logarithmic)
                    refined = rate(table,temperature,lower,upper,logarithmic=logarithmic,order=128)
                    passed = passed and close(value,refined)
                    if not logarithmic:
                        passed = passed and close(value,rate(table,temperature,lower,upper,adaptive=True))
                    values.append(value)
                result['methods'].append(dict(logEnergy=logarithmic,cccM3S=values[0],nifsM3S=values[1],ratio=values[1]/values[0]))
            results.append(result); checks.append(dict(channel=channel,temperatureEV=temperature,numericalPassed=bool(passed)))
    private.mkdir(exist_ok=False)
    (private/'results.json').write_text(json.dumps(results,indent=2)+'\n')
    summary = dict(caseCount=len(checks),passingNumericalChecks=sum(r['numericalPassed'] for r in checks),cases=checks,
        overlapSHA256=digest(base/'overlap-summary.json'),privateResultSHA256=digest(private/'results.json'),
        runnerSHA256=digest(Path(__file__)),protocolSHA256=digest(base/'WINDOW-RATE-PROTOCOL.md'),
        completeRates=False,sourcesMerged=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(checks)==30 and all(r['numericalPassed'] for r in checks) else 1)

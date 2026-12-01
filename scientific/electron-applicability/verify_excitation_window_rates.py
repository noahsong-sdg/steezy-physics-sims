"""Recompute retained shared-window contributions from independent segment integrals."""
import json
from pathlib import Path
import re
import sys
import numpy as np
from scipy.constants import elementary_charge,electron_mass
from scipy.integrate import quad
from audit_excitation_overlap import CHANNELS,digest,verified_ccc


def integral(table,temperature,lower,upper,logarithmic):
    total = 0.
    for (x0,y0),(x1,y1) in zip(table[:-1],table[1:]):
        a,b = max(lower,x0),min(upper,x1)
        if a>=b: continue
        if logarithmic:
            slope = (y1-y0)/np.log(x1/x0)
            value = quad(lambda e:(y0+slope*np.log(e/x0))*e*np.exp(-e/temperature),
                a,b,epsabs=1e-40,epsrel=1e-12)[0]
        else:
            slope = (y1-y0)/(x1-x0); intercept = y0-slope*x0
            def primitive(e):
                return -temperature*np.exp(-e/temperature)*(
                    slope*(e*e+2*temperature*e+2*temperature**2)+intercept*(e+temperature))
            value = primitive(b)-primitive(a)
        total += value
    return float(total*np.sqrt(8*elementary_charge/(np.pi*electron_mass))/temperature**1.5)


def verify(summary_path,private,ccc,nifs):
    summary = json.loads(summary_path.read_text())
    assert summary['caseCount']==summary['passingNumericalChecks']==30
    assert all(summary[k] is False for k in ('completeRates','sourcesMerged','physicalValidation','appIntegrationAllowed'))
    base = summary_path.parent
    assert summary['overlapSHA256']==digest(base/'overlap-summary.json')
    assert summary['protocolSHA256']==digest(base/'WINDOW-RATE-PROTOCOL.md')
    assert summary['runnerSHA256']==digest(private/'check_excitation_window_rates.py')
    assert summary['rawManifestSHA256']==digest(private/'manifest.json')
    manifest = json.loads((private/'manifest.json').read_text())
    for name,expected in manifest.items(): assert digest(private/name)==expected
    assert summary['privateResultSHA256']==digest(private/'results.json')
    overlap = json.loads((base/'overlap-summary.json').read_text())['sourceSHA256']
    assert digest(ccc/'inventory.json')==overlap['ccc-inventory']
    assert digest(nifs/'manifest.json')==overlap['nifs-manifest']
    for name,expected in json.loads((nifs/'manifest.json').read_text()).items(): assert digest(nifs/name)==expected
    parsed = json.loads((nifs/'parsed.json').read_text())
    chunks = re.split(r'Data Number \d+\s*<br>',(nifs/'data.html').read_text())[1:]
    thresholds = {int(re.search(r'Record No=(\d+)',c)[1]):
        float(re.search(r'Transition Energy \(eV\) = ([\deE+.-]+)',c)[1]) for c in chunks}
    results = json.loads((private/'results.json').read_text()); assert len(results)==30
    cursor = 0
    for channel,identifier in CHANNELS.items():
        original = verified_ccc(ccc,channel)
        for suffix in ('html','csv'): assert digest(ccc/f'{channel}.{suffix}')==overlap[f'{channel}.{suffix}']
        record = next(r for r in parsed if r['metadata']['recordNo']==identifier)
        assert record['metadata']['transition'].startswith('Li{2s 2S --> '+channel+' ')
        other = np.array(record['values'])[:,:2]; other[:,1]*=1e-4
        lower = max(original[0,0],other[0,0],thresholds[identifier]); upper = min(original[-1,0],other[-1,0])
        for temperature in (.5,1.,2.,5.,10.,20.):
            result = results[cursor]; check = summary['cases'][cursor]; cursor += 1
            assert (result['channel'],result['recordNo'],result['temperatureEV'],result['lowerEV'],result['upperEV'])==(channel,identifier,temperature,lower,upper)
            assert check==dict(channel=channel,temperatureEV=temperature,numericalPassed=True)
            assert len(result['methods'])==2
            for logarithmic,method in zip((False,True),result['methods']):
                assert method['logEnergy'] is logarithmic
                for table,key in ((original,'cccM3S'),(other,'nifsM3S')):
                    expected = integral(table,temperature,lower,upper,logarithmic)
                    assert np.isfinite(method[key]) and method[key]>0
                    assert abs(method[key]-expected)<=max(1e-30,1e-9*abs(expected)),(channel,temperature,key)
                assert method['ratio']==method['nifsM3S']/method['cccM3S']
    assert len(summary['cases'])==cursor==30
    print('Verified 30 source windows, 120 independent integrals, ratios, identities, and persisted counts.')


if __name__=='__main__':
    verify(*map(Path,sys.argv[1:]))

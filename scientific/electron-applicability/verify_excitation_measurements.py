"""Recompute experimental diagnostic decisions with direct segment interpolation."""
import json
from pathlib import Path
import sys
import numpy as np
from audit_excitation_overlap import digest,verified_ccc


def verify(summary_path,private,ccc,nifs):
    summary=json.loads(summary_path.read_text());base=summary_path.parent
    assert summary['pointCount']==73 and summary['diagnosticCount']==292
    assert all(summary[k] is False for k in ('beamConvolutionApplied','normalizationFitted',
        'uncertaintyQualified','physicalValidation','appIntegrationAllowed'))
    for key,name in [('overlapSHA256','overlap-summary.json'),('experimentalInventorySHA256','experimental-source-inventory.json'),
                     ('protocolSHA256','EXPERIMENTAL-COMPARISON-PROTOCOL.md')]:
        assert summary[key]==digest(base/name)
    assert summary['privateResultSHA256']==digest(private/'results.json')
    assert summary['runnerSHA256']==digest(Path(__file__).with_name('compare_excitation_measurements.py'))
    overlap=json.loads((base/'overlap-summary.json').read_text())['sourceSHA256']
    assert digest(ccc/'inventory.json')==overlap['ccc-inventory']
    assert digest(nifs/'manifest.json')==overlap['nifs-manifest']
    for name,expected in json.loads((nifs/'manifest.json').read_text()).items():assert digest(nifs/name)==expected
    for suffix in ('html','csv'):assert digest(ccc/f'2p.{suffix}')==overlap[f'2p.{suffix}']
    records=json.loads((nifs/'parsed.json').read_text())
    theory=next(r for r in records if r['metadata']['recordNo']==232033)
    table=np.array(theory['values'])[:,:2];table[:,1]*=1e-4
    tables={'ccc':verified_ccc(ccc,'2p'),'nifs':table}
    results=json.loads((private/'results.json').read_text());assert len(results)==292
    cursor=0;coverage=[]
    for identifier,count in [(9821,22),(59923,6),(9023,45)]:
        record=next(r for r in records if r['metadata']['recordNo']==identifier)
        values=np.array(record['values']);assert values.shape==(count,4)
        values[:,1:]*=1e-4
        for label,table in tables.items():
            for logarithmic in (False,True):
                compared=0;excluded=0;intervals=0
                for index,(energy,measured,plus,minus) in enumerate(values):
                    row=results[cursor];cursor+=1
                    assert (row['recordNo'],row['pointIndex'],row['energyEV'],row['source'],row['logEnergy'])==(identifier,index,energy,label,logarithmic)
                    if not table[0,0]<=energy<=table[-1,0]:
                        assert row['excluded']=='outside theory support';excluded+=1;continue
                    compared+=1
                    segment=max(0,min(len(table)-2,int(np.searchsorted(table[:,0],energy))-1))
                    (a,sa),(b,sb)=table[segment:segment+2]
                    fraction=np.log(energy/a)/np.log(b/a) if logarithmic else (energy-a)/(b-a)
                    predicted=float(sa+fraction*(sb-sa))
                    assert abs(row['predictedM2']-predicted)<=max(1e-30,abs(predicted)*1e-13)
                    assert row['differenceM2']==row['predictedM2']-measured
                    assert row['ratio']==(row['predictedM2']/measured if measured>0 else None)
                    interval=bool(measured-minus<=row['predictedM2']<=measured+plus) if plus>0 and minus>0 else None
                    assert row['insideSuppliedInterval']==interval
                    intervals+=interval is not None
                coverage.append(dict(recordNo=identifier,source=label,logEnergy=logarithmic,pointCount=count,
                    compared=compared,excluded=excluded,availableIntervals=intervals))
    assert cursor==292 and summary['coverage']==coverage
    print('Verified all 73 point identities, 292 interpolation/exclusion decisions, interval assessments, and coverage counts.')


if __name__=='__main__':verify(*map(Path,sys.argv[1:]))

"""Diagnostic resonance-excitation comparisons without physical admission."""
import json
from pathlib import Path
import sys
import numpy as np
from audit_excitation_overlap import digest,verified_ccc


def compare(table,point,logarithmic=False):
    table=np.asarray(table); point=np.asarray(point)
    if (table.ndim!=2 or table.shape[1]!=2 or len(table)<2 or point.shape!=(4,)
            or not np.isfinite(table).all() or not np.isfinite(point).all()
            or np.any(table[:,0]<=0) or np.any(np.diff(table[:,0])<=0)
            or np.any(table[:,1]<0) or point[0]<=0 or np.any(point[1:]<0)):
        raise ValueError('Require ordered nonnegative theory and a finite nonnegative measurement with positive energy.')
    energy,measured,plus,minus=point
    if not table[0,0]<=energy<=table[-1,0]:return dict(excluded='outside theory support')
    x=np.log(table[:,0]) if logarithmic else table[:,0]
    predicted=float(np.interp(np.log(energy) if logarithmic else energy,x,table[:,1]))
    return dict(predictedM2=predicted,differenceM2=float(predicted-measured),
        ratio=float(predicted/measured) if measured>0 else None,
        insideSuppliedInterval=bool(measured-minus<=predicted<=measured+plus) if plus>0 and minus>0 else None)


if __name__=='__main__':
    ccc,nifs,leads,output,private=map(Path,sys.argv[1:])
    base=output.parent
    overlap=json.loads((base/'overlap-summary.json').read_text())['sourceSHA256']
    inventory=json.loads((base/'experimental-source-inventory.json').read_text())
    for directory,manifest,want in [(nifs,'manifest.json',overlap['nifs-manifest']),
            (leads,'manifest.json',inventory['rawManifestSHA256']),
            (leads,'followup-manifest.json',inventory['followupManifestSHA256'])]:
        if digest(directory/manifest)!=want:raise ValueError('Changed source manifest.')
        for name,expected in json.loads((directory/manifest).read_text()).items():
            if digest(directory/name)!=expected:raise ValueError(f'Changed artifact: {name}')
    if digest(ccc/'inventory.json')!=overlap['ccc-inventory']:raise ValueError('Changed CCC inventory.')
    for suffix in ('html','csv'):
        if digest(ccc/f'2p.{suffix}')!=overlap[f'2p.{suffix}']:raise ValueError('Changed CCC source.')
    records=json.loads((nifs/'parsed.json').read_text())
    theory=next(r for r in records if r['metadata']['recordNo']==232033)
    if theory['metadata']['transition']!='Li{2s 2S --> 2p 2P}' or 'Schweinzer' not in theory['metadata']['author']:
        raise ValueError('Changed theoretical state or attribution.')
    table=np.array(theory['values'])[:,:2];table[:,1]*=1e-4
    tables={'ccc':verified_ccc(ccc,'2p'),'nifs':table}
    results=[];counts=[]
    for identifier,expected_count in [(9821,22),(59923,6),(9023,45)]:
        record=next(r for r in records if r['metadata']['recordNo']==identifier)
        meta=record['metadata'];values=np.array(record['values'])
        if not meta['strictlyIncreasing'] or values.shape!=(expected_count,4) or meta['transition']!='Li{2s 2S --> 2p 2P}':
            raise ValueError('Changed experimental state, count, or ordering.')
        values[:,1:]*=1e-4
        for label,table in tables.items():
            for logarithmic in (False,True):
                compared=0;excluded=0;intervals=0
                for index,point in enumerate(values):
                    result=compare(table,point,logarithmic)
                    result.update(recordNo=identifier,pointIndex=index,energyEV=float(point[0]),source=label,logEnergy=logarithmic)
                    results.append(result)
                    if 'excluded' in result:excluded+=1
                    else:
                        compared+=1;intervals+=result['insideSuppliedInterval'] is not None
                counts.append(dict(recordNo=identifier,source=label,logEnergy=logarithmic,
                    pointCount=expected_count,compared=compared,excluded=excluded,availableIntervals=intervals))
    private.mkdir(exist_ok=False)
    (private/'results.json').write_text(json.dumps(results,indent=2)+'\n')
    summary=dict(pointCount=73,diagnosticCount=len(results),coverage=counts,
        overlapSHA256=digest(base/'overlap-summary.json'),experimentalInventorySHA256=digest(base/'experimental-source-inventory.json'),
        protocolSHA256=digest(base/'EXPERIMENTAL-COMPARISON-PROTOCOL.md'),runnerSHA256=digest(Path(__file__)),
        privateResultSHA256=digest(private/'results.json'),beamConvolutionApplied=False,normalizationFitted=False,
        uncertaintyQualified=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    print('Retained 73 measurement points and 292 method-specific diagnostic decisions.')

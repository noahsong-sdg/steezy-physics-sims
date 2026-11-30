"""Alternating original/compact analytic measurements on retained fine inputs."""
import hashlib
import json
from pathlib import Path
import statistics
import sys
import numpy as np
from check_three_level_native import native
from check_three_level_direct_spatial import compare


if __name__=='__main__':
    reference,candidate,output,raw=map(Path,sys.argv[1:])
    digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    base=Path('docs/reviews/graduate-three-level-native-20261130')
    private=Path('/Users/noahs/Developer/plasma-private-data')
    qualification_path=base/'compact-summary.json'
    qualification=json.loads(qualification_path.read_text())
    if qualification['callCount']!=208 or qualification['passingCalls']!=208 or digest(candidate)!=qualification['executableSHA256']:
        raise ValueError('Require complete qualified analytic candidate')
    baselines={}
    for cells,summary_name,directory_name in [(32,'spatial-summary.json','three-level-native-spatial-20261130'),(128,'fine-spatial-summary.json','three-level-fine-spatial-20261130')]:
        path=base/summary_name; summary=json.loads(path.read_text()); directory=private/directory_name
        if digest(directory/'manifest.json')!=summary['rawManifestSHA256']:
            raise ValueError('Changed baseline manifest')
        for name,want in json.loads((directory/'manifest.json').read_text()).items():
            if digest(directory/name)!=want:raise ValueError(f'Changed baseline artifact: {name}')
        baselines[cells]=(path,summary,directory)
    original_path=base/'jacobian-summary.json'
    original=json.loads(original_path.read_text())
    if original['callCount']!=208 or original['passingCalls']!=208 or digest(reference)!=original['executableSHA256']:
        raise ValueError('Require qualified original analytic executable')
    executables=[('original',reference),('compact',candidate)]
    identities={mode:digest(exe) for mode,exe in executables}
    raw.mkdir(exist_ok=False)
    rows=[]
    cases=[(1000.,128),(100000.,128)]
    for tau,cells in cases:
        path,baseline,directory=baselines[cells]
        name=f'{tau}-1.0-0.001-{cells}-64-128'
        payload=(directory/f'{name}.in').read_text()
        initial=np.fromstring(payload.split('\n',1)[1],sep=' ')
        expected=np.loadtxt(directory/f'{name}.csv',delimiter=',',skiprows=3)
        old=next(r for r in baseline['calls'] if (r['tau'],r['theta'],r['q'],r['cells'],r['angles'],r['frequencies'])==(tau,1.,.001,cells,64,128))
        if not old['passed']:raise ValueError('Unbalanced retained input')
        for sample in range(7):
            order=executables if sample%2==0 else executables[::-1]
            for mode,exe in order:
                sent,result,row,state=native(exe.resolve(),tau,1.,.001,initial,cells=cells)
                if sent!=payload:raise ValueError('Changed paired input')
                key=f'{name}-{sample}-{mode}'
                for suffix,text in [('in',sent),('csv',result.stdout),('time.txt',result.stderr)]:
                    (raw/f'{key}.{suffix}').write_text(text)
                row.update(mode=mode,sample=sample,cells=cells,comparisonPassed=False)
                if row['passed']:row.update(compare(expected,state,old['escaped'],row['escaped']))
                rows.append(row)
                with (raw/'calls.jsonl').open('a') as stream:stream.write(json.dumps(row)+'\n')
                print(json.dumps(row),flush=True)
    results=[]
    for tau,cells in cases:
        methods={}
        for mode,_ in executables:
            selected=[r for r in rows if (r['tau'],r['cells'],r['mode'])==(tau,cells,mode)]
            methods[mode]=dict(medianSeconds=statistics.median(r['elapsedSeconds'] for r in selected),
                medianPeakRSSBytes=statistics.median(r['peakRSSBytes'] for r in selected),
                maximumPeakRSSBytes=max(r['peakRSSBytes'] for r in selected))
        results.append(dict(tau=tau,cells=cells,methods=methods,medianSpeedRatio=methods['original']['medianSeconds']/methods['compact']['medianSeconds']))
    for mode,exe in executables:
        if digest(exe)!=identities[mode]:raise ValueError('Executable changed during measurements')
    (raw/'manifest.json').write_text(json.dumps({p.name:digest(p) for p in sorted(raw.iterdir())},indent=2)+'\n')
    summary=dict(callCount=len(rows),passingCalls=sum(r['comparisonPassed'] for r in rows),calls=rows,cases=results,
        baselineSHA256={str(cells):digest(item[0]) for cells,item in baselines.items()},
        qualificationSHA256=digest(qualification_path),originalQualificationSHA256=digest(original_path),executableSHA256=identities,
        rawManifestSHA256=digest(raw/'manifest.json'),runnerSHA256=digest(Path(__file__)),
        concurrentLocalWork=True,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==28 and all(r['comparisonPassed'] for r in rows) else 1)

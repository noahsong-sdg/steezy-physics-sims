"""Alternating compact/preconditioned measurements on qualified retained inputs."""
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
    qualification_path=base/'preconditioned-replay-summary.json'
    qualification=json.loads(qualification_path.read_text())
    input_hashes={qualification_path:digest(qualification_path)}
    if qualification['callCount']!=244 or qualification['passingCalls']!=244 or digest(candidate)!=qualification['executableSHA256']:
        raise ValueError('Require complete qualified preconditioned candidate')
    baselines={}
    for cells,summary_name,directory_name in [(128,'fine-spatial-summary.json','three-level-fine-spatial-20261130'),(512,'finer-spatial-summary.json','three-level-finer-spatial-20261130')]:
        path=base/summary_name; summary=json.loads(path.read_text()); directory=private/directory_name
        input_hashes[path]=digest(path)
        if digest(directory/'manifest.json')!=summary['rawManifestSHA256']:
            raise ValueError('Changed baseline manifest')
        for name,want in json.loads((directory/'manifest.json').read_text()).items():
            if digest(directory/name)!=want:raise ValueError(f'Changed baseline artifact: {name}')
        baselines[cells]=(path,summary,directory)
    original_path=base/'larger-summary.json'
    original=json.loads(original_path.read_text())
    input_hashes[original_path]=digest(original_path)
    if original['callCount']!=208 or original['passingCalls']!=208 or digest(reference)!=original['executableSHA256']:
        raise ValueError('Require qualified original analytic executable')
    finer=baselines[512][1]
    if len(finer['calls'])!=36 or not all(c['passed'] for c in finer['calls']) or digest(reference)!=finer['executableSHA256']:
        raise ValueError('Require matching complete finer reference')
    helpers=[Path(__file__),Path(__file__).with_name('check_three_level_native.py'),Path(__file__).with_name('check_three_level_direct_spatial.py')]
    helper_hashes={p.name:digest(p) for p in helpers}
    executables=[('compact',reference),('preconditioned',candidate)]
    identities={mode:digest(exe) for mode,exe in executables}
    raw.mkdir(exist_ok=False)
    rows=[]
    cases=[(1000.,128),(100000.,128),(1000.,512),(100000.,512)]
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
        results.append(dict(tau=tau,cells=cells,methods=methods,medianSpeedRatio=methods['compact']['medianSeconds']/methods['preconditioned']['medianSeconds']))
    for mode,exe in executables:
        if digest(exe)!=identities[mode]:raise ValueError('Executable changed during measurements')
    if any(digest(p)!=helper_hashes[p.name] for p in helpers):raise ValueError('Benchmark helper changed')
    if any(digest(p)!=want for p,want in input_hashes.items()):raise ValueError('Benchmark prerequisite changed')
    (raw/'manifest.json').write_text(json.dumps({p.name:digest(p) for p in sorted(raw.iterdir())},indent=2)+'\n')
    summary=dict(callCount=len(rows),passingCalls=sum(r['comparisonPassed'] for r in rows),calls=rows,cases=results,
        baselineSHA256={str(cells):input_hashes[item[0]] for cells,item in baselines.items()},
        qualificationSHA256=input_hashes[qualification_path],originalQualificationSHA256=input_hashes[original_path],executableSHA256=identities,
        rawManifestSHA256=digest(raw/'manifest.json'),runnerSHA256=helper_hashes,
        isolatedMachine=False,physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==56 and all(r['comparisonPassed'] for r in rows) else 1)

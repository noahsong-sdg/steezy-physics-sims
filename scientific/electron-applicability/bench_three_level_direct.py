"""Alternating paired full-solve measurements on two retained spatial inputs."""
import hashlib
import json
from pathlib import Path
import statistics
import sys
import numpy as np
from check_three_level_native import native
from check_three_level_direct_spatial import compare


if __name__=='__main__':
    dense,direct,baseline_path,baseline_raw,output,raw=map(Path,sys.argv[1:])
    digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    baseline=json.loads(baseline_path.read_text())
    if baseline['caseCount']!=16 or len(baseline['calls'])!=64:
        raise ValueError('Require complete dense spatial campaign')
    if digest(baseline_raw/'manifest.json')!=baseline['rawManifestSHA256']:
        raise ValueError('Changed baseline manifest')
    for name,want in json.loads((baseline_raw/'manifest.json').read_text()).items():
        if digest(baseline_raw/name)!=want:
            raise ValueError(f'Changed baseline artifact: {name}')
    if digest(dense)!=baseline['executableSHA256']:
        raise ValueError('Wrong dense executable')
    direct_summary_path=baseline_path.with_name('direct-coupled-summary.json')
    direct_summary=json.loads(direct_summary_path.read_text())
    if direct_summary['caseCount']!=108 or direct_summary['passingCases']!=108 or digest(direct)!=direct_summary['executableSHA256']:
        raise ValueError('Require qualified baseline candidate identity')
    executable_hashes={mode:digest(exe) for mode,exe in [('dense',dense),('direct',direct)]}
    raw.mkdir(exist_ok=False)
    rows=[]
    for tau in (1.,100000.):
        name=f'{tau}-1.0-0.001-32-64-128'
        payload=(baseline_raw/f'{name}.in').read_text()
        initial=np.fromstring(payload.split('\n',1)[1],sep=' ')
        expected=np.loadtxt(baseline_raw/f'{name}.csv',delimiter=',',skiprows=3)
        old=next(r for r in baseline['calls'] if (r['tau'],r['theta'],r['q'],r['cells'],r['angles'],r['frequencies'])==(tau,1.,.001,32,64,128))
        for sample in range(7):
            order=[('dense',dense),('direct',direct)]
            if sample%2:order.reverse()
            for mode,exe in order:
                sent,result,row,state=native(exe.resolve(),tau,1.,.001,initial,cells=32)
                if sent!=payload:raise ValueError('Changed paired input')
                key=f'{name}-{sample}-{mode}'
                for suffix,text in [('in',sent),('csv',result.stdout),('time.txt',result.stderr)]:
                    (raw/f'{key}.{suffix}').write_text(text)
                row.update(mode=mode,sample=sample,comparisonPassed=False)
                if row['passed']:row.update(compare(expected,state,old['escaped'],row['escaped']))
                rows.append(row)
                with (raw/'calls.jsonl').open('a') as stream:stream.write(json.dumps(row)+'\n')
                print(json.dumps(row),flush=True)
    cases=[]
    for tau in (1.,100000.):
        methods={}
        for mode in ('dense','direct'):
            selected=[r for r in rows if r['tau']==tau and r['mode']==mode]
            methods[mode]=dict(medianSeconds=statistics.median(r['elapsedSeconds'] for r in selected),
                               medianPeakRSSBytes=statistics.median(r['peakRSSBytes'] for r in selected))
        cases.append(dict(tau=tau,methods=methods,medianSpeedRatio=methods['dense']['medianSeconds']/methods['direct']['medianSeconds']))
    for mode,exe in [('dense',dense),('direct',direct)]:
        if digest(exe)!=executable_hashes[mode]:raise ValueError('Executable changed during measurements')
    (raw/'manifest.json').write_text(json.dumps({p.name:digest(p) for p in sorted(raw.iterdir())},indent=2)+'\n')
    summary=dict(callCount=len(rows),passingCalls=sum(r['comparisonPassed'] for r in rows),calls=rows,cases=cases,
                 baselineSHA256=digest(baseline_path),directBaselineSHA256=digest(direct_summary_path),
                 executableSHA256=executable_hashes,rawManifestSHA256=digest(raw/'manifest.json'),
                 runnerSHA256=digest(Path(__file__)),concurrentScientificWork=True,
                 physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==28 and all(r['comparisonPassed'] for r in rows) else 1)

"""Require exact coupled compatibility for frequency-node reuse."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import time


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__=='__main__':
    executable,sources,baseline_summary,baseline_raw,spatial_summary,spatial_raw,output,raw=map(Path,sys.argv[1:])
    prior=[]
    for summary_path,directory,count_key,pass_key,count in [(baseline_summary,baseline_raw,'caseCount','passingCases',108),(spatial_summary,spatial_raw,'callCount','passingCalls',64)]:
        summary=json.loads(summary_path.read_text())
        if summary[count_key]!=count or summary[pass_key]!=count:
            raise ValueError('Require complete qualified direct runs')
        if digest(directory/'manifest.json')!=summary['rawManifestSHA256']:
            raise ValueError('Changed prior manifest')
        for name,want in json.loads((directory/'manifest.json').read_text()).items():
            if digest(directory/name)!=want:raise ValueError(f'Changed prior artifact: {name}')
        inputs=sorted(directory.glob('*.in'))
        if len(inputs)!=count:raise ValueError('Incorrect prior input count')
        prior.append((summary_path,directory,inputs))
    source_hashes={p.name:digest(p) for p in sources.glob('*.rs')}
    executable_hash=digest(executable)
    raw.mkdir(exist_ok=False)
    rows=[]
    for _,directory,inputs in prior:
        for source in inputs:
            name=source.stem;payload=source.read_bytes()
            start=time.monotonic()
            result=subprocess.run(['/usr/bin/time','-l',str(executable.resolve())],input=payload,capture_output=True)
            elapsed=time.monotonic()-start
            peak=re.search(rb'(\d+)\s+maximum resident set size',result.stderr)
            for suffix,data in [('in',payload),('csv',result.stdout),('time.txt',result.stderr)]:
                (raw/f'{name}.{suffix}').write_bytes(data)
            row=dict(name=name,returnCode=result.returncode,byteIdentical=result.returncode==0 and result.stdout==source.with_suffix('.csv').read_bytes(),elapsedSeconds=elapsed,peakRSSBytes=int(peak[1]) if peak else None)
            rows.append(row)
            with (raw/'calls.jsonl').open('a') as stream:stream.write(json.dumps(row)+'\n')
            print(json.dumps(row),flush=True)
    if digest(executable)!=executable_hash or {p.name:digest(p) for p in sources.glob('*.rs')}!=source_hashes:
        raise ValueError('Candidate changed during run')
    (raw/'manifest.json').write_text(json.dumps({p.name:digest(p) for p in sorted(raw.iterdir())},indent=2)+'\n')
    summary=dict(callCount=len(rows),byteIdenticalCalls=sum(r['byteIdentical'] for r in rows),calls=rows,priorSummarySHA256={p.name:digest(p) for p,_,_ in prior},candidateSourceSHA256=source_hashes,executableSHA256=executable_hash,runnerSHA256=digest(Path(__file__)),rawManifestSHA256=digest(raw/'manifest.json'),physicalValidation=False,appIntegrationAllowed=False)
    output.write_text(json.dumps(summary,indent=2)+'\n')
    sys.exit(0 if len(rows)==172 and all(r['byteIdentical'] for r in rows) else 1)

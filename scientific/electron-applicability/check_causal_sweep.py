"""Compare causal row updates with retained outputs and the prior executable."""
import hashlib
import json
from pathlib import Path
import re
import statistics
import subprocess
import sys
import time


if __name__=='__main__':
    old,new,output,raw=map(Path,sys.argv[1:])
    raw.mkdir(parents=True,exist_ok=True)
    if list(raw.iterdir()):
        raise ValueError('Use a fresh measurement directory')
    base=Path('/Users/noahs/Developer/plasma-private-data')
    files=[*sorted((base/'two-level-radiation-20261130').glob('native-*.csv')),
           *sorted((base/'two-level-mesh-20261130').glob('surface4-*-256-32-128.csv')),
           *sorted((base/'two-level-log-mesh-20261130').glob('surface-log-*-512-32-128.csv'))]
    assert len(files)==128
    compared={}
    for path in files:
        stem=path.stem
        mode='uniform'
        for candidate in ('surface-log','surface4','native'):
            if stem.startswith(candidate+'-'):
                values=stem[len(candidate)+1:].split('-')
                mode=candidate
                break
        payload=' '.join(values)+(' '+mode if mode!='native' else '')
        actual=subprocess.run([str(new.resolve())],input=payload,text=True,capture_output=True,check=True).stdout
        if actual!=path.read_text():
            raise ValueError(f'Changed retained output: {path}')
        compared[str(path)]=hashlib.sha256(path.read_bytes()).hexdigest()
    print('All 128 retained outputs remain byte-identical.',flush=True)
    measurements=[]
    for label,cells in [('short',32),('long',256)]:
        payload=f'1000 1 .001 {cells} 32 128 surface-log\n'
        for repeat in range(3):
            outputs=[]
            for kind,exe in ([('old',old),('new',new)] if repeat%2==0 else [('new',new),('old',old)]):
                start=time.monotonic()
                result=subprocess.run(['/usr/bin/time','-l',str(exe.resolve())],input=payload,text=True,capture_output=True,check=True)
                elapsed=time.monotonic()-start
                name=f'{label}-{repeat}-{kind}'
                (raw/f'{name}.csv').write_text(result.stdout)
                (raw/f'{name}.time.txt').write_text(result.stderr)
                peak=re.search(r'(\d+)\s+maximum resident set size',result.stderr)
                if peak is None:
                    raise ValueError('Missing peak RSS')
                measurements.append(dict(label=label,repeat=repeat,kind=kind,seconds=elapsed,peakRSSBytes=int(peak[1])))
                outputs.append(result.stdout)
            assert outputs[0]==outputs[1]
    summary=dict(retainedOutputCount=len(compared),byteIdentical=True,measurements=measurements,comparisons={},
                 oldExecutableSHA256=hashlib.sha256(old.read_bytes()).hexdigest(),newExecutableSHA256=hashlib.sha256(new.read_bytes()).hexdigest(),sourceSHA256=hashlib.sha256(Path(__file__).with_name('two_level_transfer.rs').read_bytes()).hexdigest(),scriptSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest())
    for label in ('short','long'):
        values={kind:statistics.median(m['seconds'] for m in measurements if m['label']==label and m['kind']==kind) for kind in ('old','new')}
        summary['comparisons'][label]=dict(oldMedianSeconds=values['old'],newMedianSeconds=values['new'],speedup=values['old']/values['new'])
    (raw/'retained-input-identities.json').write_text(json.dumps(compared,indent=2)+'\n')
    manifest={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(raw.iterdir())}
    (raw/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    summary['rawManifestSHA256']=hashlib.sha256((raw/'manifest.json').read_bytes()).hexdigest()
    output.write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary['comparisons']),flush=True)

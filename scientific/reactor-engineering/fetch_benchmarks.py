"""Fetch a small, pinned CC-BY-4.0 public benchmark subset. No solver install."""
import argparse
import hashlib
import json
from pathlib import Path
import urllib.parse
import urllib.request

REVISION='998852ecbe0aa3c9e5c957ffa6d5256d5325ed41'


def fetch(output):
    output=Path(output)
    if output.exists(): raise FileExistsError(output)
    paths=['README.md','LICENSE','jade_open_benchmarks/inputs/Oktavian/benchmark_metadata.json']
    for element in ['Cu','Cr']:
        base=f'jade_open_benchmarks/inputs/Oktavian/Oktavian_{element}'
        paths += [f'{base}/mcnp/Oktavian_{element}.i',f'{base}/openmc/geometry.xml',f'{base}/openmc/materials.xml']
        paths += [f'jade_open_benchmarks/exp_results/Oktavian/Oktavian_{element} {name} flux.csv' for name in ['Neutron','Gamma']]
    output.mkdir(parents=True);records=[]
    for path in paths:
        url=f'https://raw.githubusercontent.com/IAEA-NDS/open-benchmarks/{REVISION}/'+urllib.parse.quote(path)
        with urllib.request.urlopen(url,timeout=60) as response: data=response.read()
        dest=output/path;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
        records.append(dict(path=path,url=url,sha256=hashlib.sha256(data).hexdigest()))
    (output/'download-manifest.json').write_text(json.dumps(dict(revision=REVISION,license='CC-BY-4.0',
        attribution='IAEA-NDS open-benchmarks contributors; original OKTAVIAN experimental authors identified in benchmark references.',files=records),indent=2)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('output');a=p.parse_args();fetch(a.output)

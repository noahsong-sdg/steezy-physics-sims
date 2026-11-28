"""Download explicitly requested TENDL-2025 evaluations and reconstruct them.

Keep download failures visible. Verify the evaluated ground/metastable identity
before NJOY processing. A failed file cannot enter an activation library.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor,as_completed
import json
from pathlib import Path
import urllib.request
import tempfile
import h5py
import openmc.data
from radiation_accounting import sha


def target_tag(name):
    z,a,state=openmc.data.zam(name)
    if state not in [0,1,2]:raise ValueError(f'Unsupported target state: {name}')
    return openmc.data.ATOMIC_SYMBOL[z],f'{openmc.data.ATOMIC_SYMBOL[z]}{a:03}'+['','m','n'][state]


def fetch(name,root):
    root=Path(root);element,tag=target_tag(name)
    raw=root/'tendl-2025-selected'/f'n-{tag}.tendl'
    output=root/'processed-2025'/f'{name}.h5'
    url=f'https://tendl.imperial.ac.uk/tendl_2025/neutron_files/{element}/{tag}/lib/endf/n-{tag}.tendl'
    if output.exists():
        with h5py.File(output) as file:
            if list(file)!=[name]:raise ValueError(f'Existing evaluation does not match {name}')
        return dict(nuclide=name,status='existing',sha256=sha(output))
    raw.parent.mkdir(parents=True,exist_ok=True)
    if not raw.exists():
        partial=raw.with_suffix('.part');urllib.request.urlretrieve(url,partial);partial.rename(raw)
    evaluation=openmc.data.endf.Evaluation(raw)
    if evaluation.gnds_name!=name:raise ValueError(f'Requested {name}; evaluation is {evaluation.gnds_name}')
    work_root=root/'njoy-products';work_root.mkdir(parents=True,exist_ok=True)
    work=Path(tempfile.mkdtemp(prefix=name+'-',dir=work_root))
    data=openmc.data.IncidentNeutron.from_njoy(raw,temperatures=[293.6],njoy_exec=str(root/'njoy-build/njoy'),
        output_dir=str(work),purr=False,heatr=False,gaspr=False,stdout=False)
    if data.name!=name:raise ValueError(f'NJOY produced {data.name} for {name}')
    output.parent.mkdir(exist_ok=True);partial=output.with_suffix('.part.h5')
    data.export_to_hdf5(partial);partial.rename(output)
    return dict(nuclide=name,status='processed',url=url,rawSHA256=sha(raw),sha256=sha(output),workDirectory=str(work))


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('request',type=Path)
    p.add_argument('output',type=Path);p.add_argument('--jobs',type=int,default=1,help='Concurrent evaluation reconstructions (default: 1 to limit memory).');a=p.parse_args()
    if a.output.exists():raise FileExistsError(a.output)
    names=json.loads(a.request.read_text());results=[]
    if len(set(names))!=len(names):raise ValueError('Duplicate target names.')
    with ThreadPoolExecutor(max_workers=a.jobs) as pool:
        tasks={pool.submit(fetch,n,a.root):n for n in names}
        for task in as_completed(tasks):
            try:record=task.result()
            except Exception as error:record=dict(nuclide=tasks[task],status='failed',error=str(error))
            results.append(record);print(json.dumps(record),flush=True)
    a.output.write_text(json.dumps(dict(requestSHA256=sha(a.request),codeSHA256=sha(__file__),results=results),indent=2)+'\n')
    if any(r['status']=='failed' for r in results):raise SystemExit(1)

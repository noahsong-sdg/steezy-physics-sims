"""Run the declared native study and preserve executed identities."""
import json
from pathlib import Path
import resource
import subprocess
import sys
import time
from audit_stationary_compatibility import ROOT,sha


def run(folder):
    folder=Path(folder).resolve()
    folder.mkdir(parents=True,exist_ok=False)
    source=ROOT/'scientific/electron-applicability'
    exe=folder/'stationary-compatibility'
    subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(source/'stationary_compatibility.rs'),'-o',str(exe)],check=True)
    paths=[source/n for n in ('stationary_compatibility.rs','lithium_rates.rs','lithium_ionization.rs','run_stationary_compatibility.py','audit_stationary_compatibility.py')]
    paths += [ROOT/'docs/requirements/studies/S-01-STATIONARY-COMPATIBILITY.md',exe]
    receipt=dict(status='RUNNING',source_revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
                 sha256={str(p.relative_to(ROOT)):sha(p) for p in paths})
    path=folder/'run.json';path.write_text(json.dumps(receipt,indent=2)+'\n')
    start=time.monotonic()
    with (folder/'results.csv').open('x') as out,(folder/'stderr.log').open('x') as err:
        child=subprocess.run([str(exe)],stdout=out,stderr=err,check=False)
    receipt.update(status='RUN_COMPLETE' if child.returncode==0 else 'RUN_FAILED',returncode=child.returncode,
                   elapsed_s=time.monotonic()-start,child_peak_rss_platform_units=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)
    receipt['sha256'][str((folder/'results.csv').relative_to(ROOT))]=sha(folder/'results.csv')
    path.write_text(json.dumps(receipt,indent=2)+'\n')
    if child.returncode:
        raise RuntimeError('Native failure; preserve the receipt and output.')


if __name__=='__main__':
    run(sys.argv[1])

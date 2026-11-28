"""Compare public MCNP spectra across libraries without running private software.

The library change prevents a controlled code-equivalence claim.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re
import numpy as np
from published import align_spectrum
from compare_campaigns import describe_spectrum


def read_mctal(path,number):
    text=Path(path).read_text()
    match=re.search(r'^tally\s+'+str(number)+r'\s.*?(?=^tally\s|\Z)',text,re.M|re.S)
    if not match:raise ValueError('Missing tally.')
    block=match.group(0);energy=re.search(r'^et\s+(\d+)\s*\n(.*?)^t\s',block,re.M|re.S)
    upper=np.fromstring(energy.group(2),sep=' ');count=int(energy.group(1))
    values=np.fromstring(re.search(r'^vals\s*\n(.*?)^tfc\s',block,re.M|re.S).group(1),sep=' ')
    if len(upper)!=count-1 or len(values)!=2*count:raise ValueError('Unsupported tally dimensions.')
    pairs=values.reshape(-1,2)
    if not np.isclose(pairs[:-1,0].sum(),pairs[-1,0],rtol=2e-5):raise ValueError('Tally total differs from bin sum.')
    return np.r_[0,upper],pairs[:-1,0],pairs[:-1,0]*pairs[:-1,1]


def report(archive,jade,directory):
    archive,jade,directory=map(Path,[archive,jade,directory])
    if directory.exists():raise FileExistsError(directory)
    directory.mkdir(parents=True);records=[];hashes={}
    for element in ['Cu','Cr']:
        for library in ['endfb80','jeff33','jendl40','tendl17']:
            path=archive/f'MCNP/outp_{library}/mct_oktavian_{element}';stats={};spectra={}
            hashes[str(path)]=hashlib.sha256(path.read_bytes()).hexdigest()
            for number,particle,label in [(21,'neutron','Neutron'),(41,'photon','Gamma')]:
                measured=jade/f'jade_open_benchmarks/exp_results/Oktavian/Oktavian_{element} {label} flux.csv'
                with measured.open() as stream:rows=list(csv.DictReader(stream))
                edges,mean,se=read_mctal(path,number)
                spectra[particle]=align_spectrum(edges,mean,se,rows,particle)
                stats[particle]=describe_spectrum(spectra[particle],particle)
                hashes[str(measured)]=hashlib.sha256(measured.read_bytes()).hexdigest()
            records.append(dict(element=element,library=library,statistics=stats,spectra=spectra))
    result=dict(qualified=False,records=records,inputSHA256=hashes,
        interpretation='Official archived MCNP results, not new MCNP runs. Shared corrected bin alignment. Library spread is diagnostic, not a probability or an error bound. Local OpenMC uses a different library.')
    (directory/'summary.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n');return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for key in ['archive','jade','directory']:p.add_argument(key)
    a=p.parse_args();report(a.archive,a.jade,a.directory)

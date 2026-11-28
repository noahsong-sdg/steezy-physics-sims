"""Check JADE measurements against the original explicit OKTAVIAN intervals."""
import argparse
import csv
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import numpy as np


def difference(original,converted):
    before,after=Decimal(str(original)),Decimal(converted)
    if before==after:return 'exact'
    if before==Decimal('1e-38') and after==0:return 'tiny-table-value-converted-to-zero'
    if before.quantize(Decimal(1).scaleb(after.as_tuple().exponent))==after:return 'decimal-rounding'
    return 'unexplained'


def check(archive,jade,output):
    archive,jade,output=map(Path,[archive,jade,output]);records=[];hashes={}
    if output.exists():raise FileExistsError(output)
    for element in ['Cu','Cr']:
        for number,particle,label in [(21,'neutron','Neutron'),(41,'photon','Gamma')]:
            original=archive/f'oktavian_exp/oktavian_{element}_tal{number}.exp'
            data=np.loadtxt(original);path=jade/f'jade_open_benchmarks/exp_results/Oktavian/Oktavian_{element} {label} flux.csv'
            with path.open() as stream:rows=list(csv.DictReader(stream))
            if len(rows)!=len(data):raise ValueError('Measurement counts differ.')
            differences=[];changes=[]
            for row in rows:
                edges=np.sort(data[:,1:3],axis=1);labels=edges[:,1 if particle=='neutron' else 0]
                i=int(np.argmin(abs(labels-float(row['Energy']))))
                if not np.isclose(labels[i],float(row['Energy']),rtol=1e-4,atol=1e-5):raise ValueError('Original experimental interval differs.')
                for column,key in [(3,'Value'),(4,'Error')]:
                    kind=difference(data[i,column],row[key])
                    if kind!='exact':changes.append(dict(energyMeV=float(row['Energy']),field=key,original=float(data[i,column]),converted=float(row[key]),classification=kind))
                differences.append(abs(labels[i]-float(row['Energy'])))
            records.append(dict(element=element,particle=particle,measurements=len(rows),maximumLabelRoundingMeV=max(differences),differences=changes,unexplainedDifferenceCount=sum(r['classification']=='unexplained' for r in changes)))
            for p in [original,path]:hashes[str(p)]=hashlib.sha256(p.read_bytes()).hexdigest()
    result=dict(qualified=False,records=records,inputSHA256=hashes,
        interpretation='Original and converted values retained. Decimal rounding and conversion of 1e-38 table entries to zero are explicit. Confidence and covariance are not inferred. Remaining C/E disagreement cannot be corrected by changing these measured values.')
    output.write_text(json.dumps(result,indent=2)+'\n');return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ['archive','jade','output']:p.add_argument(k)
    a=p.parse_args();check(a.archive,a.jade,a.output)

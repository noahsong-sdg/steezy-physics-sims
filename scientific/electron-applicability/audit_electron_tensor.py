"""Independent tensor quadrature; keep lithium-dependent results beside source data."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import numpy as np
from scipy.integrate import quad
from scipy.special import gammainc

ROOT=Path(__file__).resolve().parents[2]
MASS=9.1093837139e-31
E=1.602176634e-19
N=10/(1.380649e-23*500)
HEADER='temperature_ev,magnetic_t,log_interpolation,intervals,parallel_per_ne,pedersen_per_ne,hall_per_ne'.split(',')
EXPECTED=set(itertools.product((.5,1.,2.,5.,10.,20.),(0.,.05,.5),(0,1),(128,256,512)))

def load(path):
    rows={}
    with path.open() as stream:
        reader=csv.DictReader(stream)
        if reader.fieldnames!=HEADER: raise ValueError('Tensor output schema mismatch.')
        for item in reader:
            values=[float(item[k]) for k in HEADER];key=tuple(values[:4])
            if key not in EXPECTED or key in rows or not all(math.isfinite(v) for v in values) or min(values[4:])<0:
                raise ValueError('Invalid or duplicate tensor output.')
            rows[key]=np.array(values[4:])
        if set(rows)!=EXPECTED: raise ValueError('Incomplete tensor campaign.')
    return rows

def reference(table,t,b,logarithmic):
    x,y=table[:,0],table[:,1];omega=E*b/MASS
    def interpolate(energy):
        if not x[0]<=energy<=x[-1]: raise ValueError('Energy outside supplied window.')
        if logarithmic: return float(np.exp(np.interp(np.log(energy),np.log(x),np.log(y))))
        return float(np.interp(energy,x,y))
    def integrand(energy,j):
        nu=N*interpolate(energy)*math.sqrt(2*E*energy/MASS)
        f=2*math.sqrt(energy)*math.exp(-energy/t)/(math.sqrt(math.pi)*t**1.5)
        return energy*f*(1/nu,nu/(nu*nu+omega*omega),omega/(nu*nu+omega*omega))[j]
    return np.array([sum(quad(integrand,a,z,args=(j,),epsabs=1e-25,epsrel=1e-11)[0]
                          for a,z in zip(x[:-1],x[1:]))*2*E*E/(3*MASS*t) for j in range(3)])

def compare(rows,table):
    maximum_error=0.;maximum_refinement=0.;failures=[]
    for t,b,log in itertools.product((.5,1.,2.,5.,10.,20.),(0.,.05,.5),(0,1)):
        expected=reference(table,t,b,log)
        errors=[]
        for intervals in (128,256,512):
            actual=rows[(t,b,log,intervals)]
            if actual[1]>actual[0] or (b==0 and (actual[2]!=0 or actual[1]!=actual[0])):
                raise ValueError('Tensor symmetry or dissipative bound failed.')
            if actual[0]!=rows[(t,0.,log,intervals)][0]: raise ValueError('Parallel response depends on B.')
            positive=expected>0
            if not np.array_equal(actual[~positive],expected[~positive]): raise ValueError('Expected zero response is nonzero.')
            errors.append(float(np.max(np.abs(actual[positive]/expected[positive]-1))))
        fine=rows[(t,b,log,512)];medium=rows[(t,b,log,256)];positive=fine>0
        refinement=float(np.max(np.abs(medium[positive]/fine[positive]-1)))
        maximum_error=max(maximum_error,errors[-1]);maximum_refinement=max(maximum_refinement,refinement)
        if errors[-1]>=1e-6 or refinement>=1e-6 or errors[1]>errors[0]+1e-10 or errors[2]>errors[1]+1e-10:
            failures.append({'temperature_ev':t,'magnetic_t':b,'log_interpolation':log,'errors':errors,'refinement':refinement})
    return {'max_independent_relative_error':maximum_error,'max_refinement_relative_difference':maximum_refinement,'failures':failures}

def verified_table(directory):
    inventory=json.loads((directory/'inventory.json').read_text())
    record=next(r for r in inventory['records'] if r['channel']=='momentum_transfer')
    raw=directory/'momentum_transfer.html'
    if hashlib.sha256(raw.read_bytes()).hexdigest()!=record['sha256']: raise ValueError('CCC response identity changed.')
    extracted=np.array([(float(a),float(b)*1e-4) for a,b in re.findall(
        r'<TR><TD ALIGN=RIGHT>\s*([\deE+.-]+)<TD><TD><TD ALIGN=RIGHT>\s*([\deE+.-]+)',raw.read_text())])
    with (directory/'momentum_transfer.csv').open() as stream:
        if next(csv.reader(stream))!=['energy_ev','cross_section_m2']: raise ValueError('Momentum-transfer input schema mismatch.')
    table=np.loadtxt(directory/'momentum_transfer.csv',delimiter=',',skiprows=1)
    if not np.array_equal(extracted,table) or len(table)!=record['points'] or [table[0,0],table[-1,0]]!=[.05,15.]:
        raise ValueError('Parsed momentum-transfer table differs from the retained raw response.')
    return table

def audit(directory,binary):
    table=verified_table(directory)
    raw=directory/'momentum_transfer.html'
    output=directory/'electron-tensor.csv';rows=load(output);comparison=compare(rows,table)
    with tempfile.TemporaryDirectory() as temporary:
        temp=Path(temporary);frequency=1e9
        energy=np.array([.05,.1,.2,.4,1.,2.,5.,10.,15.])
        sigma=frequency/(N*np.sqrt(2*E*energy/MASS))
        synthetic=temp/'constant-nu.csv'
        with synthetic.open('w') as stream:
            writer=csv.writer(stream);writer.writerow(('energy_ev','cross_section_m2'));writer.writerows(zip(energy,sigma))
        result=subprocess.run([str(binary),str(synthetic)],check=True,capture_output=True,text=True)
        path=temp/'synthetic.csv';path.write_text(result.stdout);synthetic_rows=load(path);max_drude_error=0.
        for t,b in itertools.product((.5,1.,2.,5.,10.,20.),(0.,.05,.5)):
            moment=float(gammainc(2.5,15/t)-gammainc(2.5,.05/t))
            parallel=E*E/(MASS*frequency)*moment;omega=E*b/MASS
            expected=np.array([parallel,parallel*frequency**2/(frequency**2+omega**2),parallel*frequency*omega/(frequency**2+omega**2)])
            actual=synthetic_rows[(t,b,1,512)];positive=expected>0
            max_drude_error=max(max_drude_error,float(np.max(np.abs(actual[positive]/expected[positive]-1))))
        assert max_drude_error<1e-8
        original=output.read_text().splitlines();nan=original.copy();parts=nan[1].split(',');parts[4]='nan';nan[1]=','.join(parts)
        for variant in (['old,schema',*original[1:]],original[:-1],original+[original[1]],nan):
            bad=temp/'bad.csv';bad.write_text('\n'.join(variant)+'\n')
            try: load(bad)
            except ValueError: pass
            else: raise AssertionError('Invalid persisted tensor output accepted.')
    performance=directory/'electron-tensor-performance.log'
    timing=performance.read_text()
    peak_rss=int(re.search(r'(\d+)\s+maximum resident set size',timing).group(1))
    elapsed=float(re.search(r'([\d.]+) real',timing).group(1))
    paths=[performance,Path(__file__),ROOT/'scientific/electron-applicability/electron_tensor.rs',
        ROOT/'docs/requirements/studies/S-01-ELECTRON-TENSOR-WINDOW.md',directory/'momentum_transfer.csv',raw,directory/'inventory.json',output,binary]
    evidence={'status':'TENSOR_WINDOW_PASS' if not comparison['failures'] else 'TENSOR_WINDOW_FAIL','rows':len(rows),
        **comparison,'max_constant_nu_drude_relative_error':max_drude_error,'rejected_persisted_controls':4,'native_peak_rss_bytes':peak_rss,'native_elapsed_seconds':elapsed,
        'scope':'Elastic Maxwellian response window only. No missing-energy extrapolation or app admission.',
        'sha256':{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (directory/'electron-tensor-evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k!='sha256'}))
    if comparison['failures']: raise SystemExit('Tensor criteria failed; retain evidence.')

if __name__=='__main__':
    if len(sys.argv)!=3: raise SystemExit('Supply restricted data directory and native tensor executable.')
    audit(Path(sys.argv[1]),Path(sys.argv[2]))

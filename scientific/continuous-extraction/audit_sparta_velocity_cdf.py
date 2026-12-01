"""Independent truncated ballistic integrals and local velocity CDF checks."""
import hashlib
import itertools
import json
import math
from pathlib import Path
import re
import numpy as np
from scipy.integrate import quad
from scipy.special import erf
from audit_sparta_local import HEADER as LOCAL_HEADER, parse as parse_local, overlap, analytic, TIMES
from audit_sparta_local_precision import load as load_prior
from benchmark_sparta_velocity_cdf import ROOT, OUT, PRIOR, SETTINGS, ETAS, CUTS, CHANNELS, input_text
from benchmark_sparta_collisional import RADIUS, LENGTH

HEADER=LOCAL_HEADER+[f'c_shape[{i}]' for i in range(1,len(CHANNELS)+1)]
EXPECTED=set(itertools.product(range(4),ETAS,range(1,9)))

def axial(q,cut):
    if q==0: return float(erf(cut/math.sqrt(2)))
    ell=LENGTH/RADIUS;h=min(cut,ell/q)
    return float(erf(h/math.sqrt(2))-math.sqrt(2/math.pi)*q/ell*(-math.expm1(-h*h/2)))

def radial(q,b,cut):
    if q==0: return b*b*(-math.expm1(-cut*cut/2))
    if b==0: return 0.
    limit=min(cut,(1+b)/q)
    if limit==0: return 0.
    points=sorted(set(x for x in ((1-b)/q,1.,2.,4.,8.,12.) if 0<x<limit))
    return quad(lambda u:u*math.exp(-u*u/2)*overlap(b,q*u),0,limit,
                points=points,epsabs=1e-12,epsrel=1e-12)[0]

def reference(q):
    result=[]
    for b,direction,cut in CHANNELS:
        radial_cut=math.inf if direction=='axial' else cut
        axial_cut=cut if direction=='axial' else math.inf
        r=radial(q,(b+1)/4,radial_cut)-radial(q,b/4,radial_cut)
        result.append(r*axial(q,axial_cut))
    return np.array(result).reshape((4,2,len(CUTS)))

def parse(text,base):
    lines=text.splitlines();starts=[i for i,line in enumerate(lines) if line.split()==HEADER]
    if len(starts)!=1: raise ValueError('Missing or duplicate CDF schema.')
    start=starts[0];cdf=[];trimmed=lines.copy();trimmed[start]=' '.join(LOCAL_HEADER)
    for ti in range(5):
        index=start+1+ti
        if index>=len(lines): raise ValueError('Missing CDF time row.')
        parts=lines[index].split()
        if len(parts)!=len(HEADER): raise ValueError('Invalid CDF row length.')
        values=np.array([float(v) for v in parts[17:]])/(base['particles']*RADIUS/2)
        if not np.isfinite(values).all() or (values<0).any(): raise ValueError('Invalid CDF inventory.')
        cdf.append(values.reshape((4,2,len(CUTS))))
        trimmed[index]=' '.join(parts[:17])
    local=parse_local('\n'.join(trimmed),base['particles'],base['steps'],base['axial_cells'],base['radial_cells'],
                      base['initial_physical_number'],base['eta'])
    for ti,values in enumerate(cdf):
        if (np.diff(values,axis=2)<-1e-11).any() or (values-local[ti]['moments'][:,0,None,None]>1e-11).any():
            raise ValueError('CDF violates monotonicity or annular inventory.')
        if base['eta']==0 and TIMES[ti]>0:
            for b in range(4):
                for j,cut in enumerate(CUTS):
                    if cut>=(1+(b+1)/4)/TIMES[ti] and abs(values[b,1,j]-local[ti]['moments'][b,0])>1e-11:
                        raise ValueError('Ballistic transverse cutoff violates the geometric speed bound.')
    return [{'cdf':v,**l} for v,l in zip(cdf,local)]

def load(manifest,prior):
    original=load_prior(prior);bases={tuple(r[k] for k in ('setting','eta','key')):r for r in prior['runs']}
    qualified=json.loads((PRIOR/'evidence.json').read_text())['sha256']
    expected_templates={str((ROOT/r['directory']/'in.cylinder').relative_to(ROOT)) for r in prior['runs']}
    if set(manifest['template_sha256'])!=expected_templates: raise ValueError('Unexpected CDF templates.')
    for name,digest in manifest['template_sha256'].items():
        if digest!=qualified[name] or digest!=hashlib.sha256((ROOT/name).read_bytes()).hexdigest():
            raise ValueError('Unqualified or altered CDF template.')
    rows={}
    for item in manifest['runs']:
        key=tuple(item[k] for k in ('setting','eta','key'))
        if key not in EXPECTED or key in rows or item['returncode']!=0: raise ValueError('Invalid or duplicate CDF run.')
        base=bases[key]
        for field in ('particles','steps','axial_cells','radial_cells','initial_physical_number'):
            if item[field]!=base[field]: raise ValueError('CDF physical or numerical settings changed.')
        setting,eta,seed=key;directory=ROOT/item['directory']
        if directory!=OUT/f's{setting}-e{eta}-k{seed}': raise ValueError('Unexpected CDF directory.')
        template=ROOT/base['directory']/'in.cylinder'
        if (directory/'in.cylinder').read_text()!=input_text(template.read_text()): raise ValueError('CDF input was altered.')
        rows[key]=parse((directory/'screen.log').read_text(),base)
        for new,old in zip(rows[key],original[key]):
            if not np.array_equal(new['moments'],old['moments']) or any(new[f]!=old[f] for f in
                    ('empty_fraction','below_two_fraction','axis_mean_particles','computational_count')):
                raise ValueError('CDF diagnostics changed retained physical observables.')
    if set(rows)!=EXPECTED: raise ValueError('Incomplete CDF campaign.')
    return rows

def screen(values,target,scale,precision=False):
    v=np.asarray(values);mean=float(v.mean());target=float(target);scale=float(scale)
    if len(v)!=8 or not np.isfinite(v).all() or not math.isfinite(scale) or scale<=0:
        raise ValueError('CDF screen needs eight finite values and a positive local inventory.')
    se=float(v.std(ddof=1)/math.sqrt(len(v)))
    error=6*se if precision else abs(mean-target);budget=.05*scale if precision else 6*se+.01*scale
    return {'mean':mean,'target':target,'standard_error':se,'annular_scale':scale,'error':error,'budget':budget,'pass':error<=budget}

def audit():
    manifest=json.loads((OUT/'run-manifest.json').read_text());prior=json.loads((PRIOR/'run-manifest.json').read_text())
    for field in ('source_revision','executable_sha256'):
        if manifest[field]!=prior[field]: raise ValueError('Native CDF identity changed.')
    rows=load(manifest,prior);refs={q:reference(q) for q in TIMES};inventory={q:analytic(q)[:,0] for q in TIMES}
    for q in TIMES:
        for b in range(4):
            assert axial(q,0.)==0 and radial(q,b/4,0.)==0
            full=(radial(q,(b+1)/4,math.inf)-radial(q,b/4,math.inf))*axial(q,math.inf)
            assert abs(full-inventory[q][b])<1e-10
        assert (np.diff(refs[q],axis=2)>=-1e-12).all()
    for b,direction,cut in CHANNELS:
        index=(b,0 if direction=='axial' else 1,CUTS.index(cut))
        initial_fraction=erf(cut/math.sqrt(2)) if direction=='axial' else -math.expm1(-cut*cut/2)
        assert abs(refs[0.][index]-((b+1)**2-b*b)/16*initial_fraction)<1e-12
    analytic_checks=[];refinements=[];precision_checks=[]
    for s,ti,b,d,j in itertools.product(range(4),range(5),range(4),range(2),range(len(CUTS))):
        analytic_checks.append({'setting':s,'q':TIMES[ti],'annulus':b,'direction':d,'cut':CUTS[j],
            **screen([rows[(s,0.,k)][ti]['cdf'][b,d,j] for k in range(1,9)],refs[TIMES[ti]][b,d,j],inventory[TIMES[ti]][b])})
    for (coarse,fine),eta,ti,b,d,j in itertools.product(((0,1),(1,2),(2,3)),ETAS,range(5),range(4),range(2),range(len(CUTS))):
        scale=np.mean([rows[(coarse,eta,k)][ti]['moments'][b,0] for k in range(1,9)])
        differences=[rows[(fine,eta,k)][ti]['cdf'][b,d,j]-rows[(coarse,eta,k)][ti]['cdf'][b,d,j] for k in range(1,9)]
        refinements.append({'coarse':coarse,'fine':fine,'eta':eta,'q':TIMES[ti],'annulus':b,'direction':d,'cut':CUTS[j],
                            **screen(differences,0.,scale)})
    for eta,ti,b,d,j in itertools.product(ETAS,range(5),range(4),range(2),range(len(CUTS))):
        scale=np.mean([rows[(3,eta,k)][ti]['moments'][b,0] for k in range(1,9)])
        precision_checks.append({'eta':eta,'q':TIMES[ti],'annulus':b,'direction':d,'cut':CUTS[j],
            **screen([rows[(3,eta,k)][ti]['cdf'][b,d,j] for k in range(1,9)],0.,scale,precision=True)})
    sample=manifest['runs'][0];text=(ROOT/sample['directory']/'screen.log').read_text();lines=text.splitlines()
    start=next(i for i,line in enumerate(lines) if line.split()==HEADER)
    bad_nan=lines.copy();parts=bad_nan[start+1].split();parts[17]='nan';bad_nan[start+1]=' '.join(parts)
    bad_order=lines.copy();parts=bad_order[start+1].split();parts[17]='1e99';bad_order[start+1]=' '.join(parts)
    duplicate=lines.copy();duplicate[start+2]=duplicate[start+1]
    for bad in (text.replace('c_shape[1]','old_cdf'),'\n'.join(lines[:start+5]),'\n'.join(bad_nan),'\n'.join(bad_order),'\n'.join(duplicate)):
        try: parse(bad,sample)
        except ValueError: pass
        else: raise AssertionError('Invalid CDF log accepted.')
    for mode in range(5):
        bad=json.loads(json.dumps(manifest))
        if mode==0: bad['runs'].pop()
        if mode==1: bad['runs'].append(bad['runs'][0])
        if mode==2: bad['runs'][0]['steps']=1
        if mode==3: bad['runs'][0]['initial_physical_number']=float('nan')
        if mode==4: bad['template_sha256'][next(iter(bad['template_sha256']))]='0'*64
        try: load(bad,prior)
        except ValueError: pass
        else: raise AssertionError('Invalid CDF manifest accepted.')
    assert screen([.5,1.5]*4,1.,1.)['pass'] and not screen([.5,1.5]*4,0.,1.,precision=True)['pass']
    failures=[g for g in analytic_checks+refinements+precision_checks if not g['pass']]
    performance=[(ROOT/r['directory']/'performance.log').read_text() for r in manifest['runs']]
    rss=[int(re.search(r'(\d+)\s+maximum resident set size',v).group(1)) for v in performance]
    elapsed=[float(re.search(r'([\d.]+) real',v).group(1)) for v in performance]
    paths=[p for p in OUT.rglob('*') if p.is_file() and p.name!='evidence.json']
    paths.extend([Path(__file__),ROOT/'scientific/continuous-extraction/benchmark_sparta_velocity_cdf.py',
        ROOT/'scientific/continuous-extraction/audit_sparta_local.py',ROOT/'scientific/continuous-extraction/audit_sparta_local_precision.py',
        ROOT/'docs/requirements/studies/S-01-SPARTA-VELOCITY-CDF.md',PRIOR/'run-manifest.json',PRIOR/'evidence.json'])
    evidence={'status':'VELOCITY_CDF_PASS' if not failures else 'VELOCITY_CDF_FAIL','runs':len(rows),
        'analytic_checks':analytic_checks,'refinements':refinements,'precision_checks':precision_checks,'failed_checks':failures,
        'rejected_log_controls':5,'rejected_manifest_controls':5,'diagnostic_noninterference':'Exact retained moments, occupancy, and counts at all 480 snapshots.',
        'peak_rss_bytes_range':[min(rss),max(rss)],'elapsed_seconds_range':[min(elapsed),max(elapsed)],
        'scope':'Four speed thresholds per direction and annulus; not a complete distribution or physical validation.',
        'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({'status':evidence['status'],'failures':failures,'peak_rss_bytes_range':evidence['peak_rss_bytes_range']}))
    if failures: raise SystemExit('CDF criteria failed; retain evidence.')

if __name__=='__main__': audit()

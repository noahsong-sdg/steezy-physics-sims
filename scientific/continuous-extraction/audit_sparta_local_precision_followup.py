"""Evaluate the fixed 32-key follow-up without replacing the failed campaign."""
import hashlib
import json
import math
from pathlib import Path
import re
import numpy as np
from audit_sparta_local import parse, TIMES
from audit_sparta_local_precision import load as load_original, FIELDS
from benchmark_sparta_local_precision_followup import ROOT, OUT, PRIOR


def load(manifest,prior):
    base=next(r for r in prior['runs'] if (r['setting'],r['eta'],r['key'])==(3,1.,1))
    template=ROOT/base['directory']/'in.cylinder'
    if manifest['template']!=str(template.relative_to(ROOT)) or manifest['template_sha256']!=hashlib.sha256(template.read_bytes()).hexdigest():
        raise ValueError('Follow-up template changed.')
    prior_evidence=json.loads((PRIOR/'evidence.json').read_text())
    if prior_evidence['sha256'][manifest['template']]!=manifest['template_sha256']:
        raise ValueError('Follow-up template is not the retained original.')
    text=template.read_text();lines=text.splitlines()
    if lines.count('seed 1')!=1: raise ValueError('Invalid follow-up seed template.')
    rows={}
    for item in manifest['runs']:
        key=item['key']
        if key not in range(9,33) or key in rows or item['returncode']!=0:
            raise ValueError('Invalid follow-up key or outcome.')
        for field in ('setting','eta','particles','steps','axial_cells','radial_cells','initial_physical_number'):
            if item[field]!=base[field]: raise ValueError('Follow-up physical or numerical settings changed.')
        directory=ROOT/item['directory']
        if directory!=OUT/f'k{key}': raise ValueError('Unexpected follow-up directory.')
        expected='\n'.join(f'seed {key}' if line=='seed 1' else line for line in lines)+'\n'
        if (directory/'in.cylinder').read_text()!=expected: raise ValueError('Follow-up input changed beyond seed.')
        rows[key]=parse((directory/'screen.log').read_text(),base['particles'],base['steps'],base['axial_cells'],
                        base['radial_cells'],base['initial_physical_number'],base['eta'])
    if set(rows)!=set(range(9,33)): raise ValueError('Incomplete follow-up campaign.')
    return rows

def precision(values):
    values=np.asarray(values,dtype=float)
    if len(values)!=32 or not np.isfinite(values).all(): raise ValueError('Thirty-two finite independent keys required.')
    mean=float(values.mean())
    if mean<=0: raise ValueError('Local moment must have a positive mean.')
    se=float(values.std(ddof=1)/math.sqrt(len(values)))
    return {'mean':mean,'standard_error':se,'six_se_relative':6*se/mean,'budget_relative':.05,'pass':6*se<=.05*mean}

def audit():
    manifest=json.loads((OUT/'run-manifest.json').read_text())
    prior=json.loads((PRIOR/'run-manifest.json').read_text())
    for field in ('source_revision','executable_sha256'):
        if manifest[field]!=prior[field]: raise ValueError('Native follow-up identity changed.')
    original=load_original(prior)
    original_evidence=json.loads((PRIOR/'evidence.json').read_text())
    if original_evidence['status']!='LOCAL_PRECISION_FAIL': raise ValueError('Original failed outcome was not retained.')
    rows=load(manifest,prior)
    rows.update({k:original[(3,1.,k)] for k in range(1,9)})
    checks=[]
    for ti,q in enumerate(TIMES):
        for b in range(4):
            checks.append({'eta':1.,'q':q,'annulus':b,'checks':{field:precision([rows[k][ti]['moments'][b,j] for k in range(1,33)])
                          for j,field in enumerate(FIELDS)}})
    for mode in range(5):
        bad=json.loads(json.dumps(manifest))
        if mode==0: bad['runs'].pop()
        if mode==1: bad['runs'].append(bad['runs'][0])
        if mode==2: bad['runs'][0]['steps']=1
        if mode==3: bad['runs'][0]['initial_physical_number']=float('nan')
        if mode==4: bad['template_sha256']='0'*64
        try: load(bad,prior)
        except ValueError: pass
        else: raise AssertionError('Invalid follow-up manifest accepted.')
    assert precision(np.ones(32))['pass'] and not precision([.5,1.5]*16)['pass']
    for bad in (np.ones(31),[float('nan')]*32):
        try: precision(bad)
        except ValueError: pass
        else: raise AssertionError('Invalid follow-up sample accepted.')
    failures=[g for g in checks if not all(c['pass'] for c in g['checks'].values())]
    performance=[(ROOT/r['directory']/'performance.log').read_text() for r in manifest['runs']]
    rss=[int(re.search(r'(\d+)\s+maximum resident set size',v).group(1)) for v in performance]
    elapsed=[float(re.search(r'([\d.]+) real',v).group(1)) for v in performance]
    paths=[p for p in OUT.rglob('*') if p.is_file() and p.name!='evidence.json']
    paths.extend([Path(__file__),ROOT/'scientific/continuous-extraction/benchmark_sparta_local_precision_followup.py',
        ROOT/'scientific/continuous-extraction/audit_sparta_local_precision.py',
        ROOT/'scientific/continuous-extraction/audit_sparta_local.py',
        ROOT/'docs/requirements/studies/S-01-SPARTA-LOCAL-PRECISION-FOLLOWUP.md',
        PRIOR/'evidence.json',PRIOR/'run-manifest.json'])
    evidence={'status':'FOLLOWUP_PRECISION_PASS' if not failures else 'FOLLOWUP_PRECISION_FAIL',
        'new_runs':24,'combined_independent_runs':32,'original_status':original_evidence['status'],
        'precision_checks':checks,'failed_groups':failures,'rejected_manifest_controls':5,'sample_controls':'PASS',
        'peak_rss_bytes_range':[min(rss),max(rss)],'elapsed_seconds_range':[min(elapsed),max(elapsed)],
        'scope':'Fixed-size sampling follow-up after a selected failure. Original agreement and refinement evidence remains separate.',
        'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    (OUT/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps({k:v for k,v in evidence.items() if k not in ('sha256','precision_checks')}))
    if failures: raise SystemExit('Fixed follow-up precision check failed; retain evidence.')

if __name__=='__main__': audit()

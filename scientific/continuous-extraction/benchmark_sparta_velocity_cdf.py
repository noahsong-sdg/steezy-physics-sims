"""Add weighted particle velocity cumulative diagnostics to retained inputs."""
import hashlib
import itertools
import json
import math
import subprocess
from benchmark_sparta_local_precision import ROOT, OUT as PRIOR, SETTINGS, ETAS
from benchmark_sparta_collisional import SOURCE, EXE, MASS, K, TEMP, RADIUS

OUT=ROOT/'output/graduate-sparta-velocity-cdf-20261130'
CUTS=(.5,1.,2.,3.)
CHANNELS=tuple(itertools.product(range(4),('axial','transverse'),CUTS))

def input_text(template):
    lines=template.splitlines()
    headers=[line for line in lines if line.startswith('stats_style ')]
    if len(headers)!=1 or headers[0]!='stats_style step np '+' '.join(f'c_local[{i}]' for i in range(1,16)):
        raise ValueError('Unexpected source statistics schema.')
    sigma=math.sqrt(K*TEMP/MASS)
    commands=['compute radius property/grid all yc','variable weight particle grid2part(c_radius)']
    for i,(b,direction,cut) in enumerate(CHANNELS):
        lo=RADIUS*b/4;hi=RADIUS*(b+1)/4;speed=cut*sigma
        condition=f'abs(vx)<={speed:.17e}' if direction=='axial' else f'(vy*vy+vz*vz)<={speed*speed:.17e}'
        commands.append(f'variable cdf{i} particle "v_weight*(y>={lo:.17e})*(y<{hi:.17e})*({condition})"')
    commands.append('compute shape reduce sum '+' '.join(f'v_cdf{i}' for i in range(len(CHANNELS))))
    result=[]
    for line in lines:
        if line==headers[0]:
            result.extend(commands)
            result.append(line+' '+' '.join(f'c_shape[{i}]' for i in range(1,len(CHANNELS)+1)))
        else: result.append(line)
    return '\n'.join(result)+'\n'

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    identity=json.loads((PRIOR/'run-manifest.json').read_text())
    qualified=json.loads((PRIOR/'evidence.json').read_text())['sha256']
    revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=SOURCE,text=True).strip()
    digest=hashlib.sha256(EXE.read_bytes()).hexdigest()
    if revision!=identity['source_revision'] or digest!=identity['executable_sha256']:
        raise SystemExit('Native identity changed.')
    for name in ('li.species','li-a1.0.vss'):
        (OUT/name).write_bytes((PRIOR/name).read_bytes())
    manifest={'source_revision':revision,'executable_sha256':digest,'runs':[],'template_sha256':{}}
    for base in identity['runs']:
        template=ROOT/base['directory']/'in.cylinder';name=str(template.relative_to(ROOT));sha=hashlib.sha256(template.read_bytes()).hexdigest()
        if qualified[name]!=sha: raise ValueError('Retained native template changed.')
        manifest['template_sha256'][name]=sha
        setting,eta,key=(base[k] for k in ('setting','eta','key'))
        directory=OUT/f's{setting}-e{eta}-k{key}';directory.mkdir(exist_ok=True)
        (directory/'in.cylinder').write_text(input_text(template.read_text()))
        with (directory/'screen.log').open('w') as screen,(directory/'performance.log').open('w') as performance:
            result=subprocess.run(['/usr/bin/time','-l',str(EXE),'-in','in.cylinder','-log','solver.log'],cwd=directory,stdout=screen,stderr=performance)
        manifest['runs'].append({**base,'directory':str(directory.relative_to(ROOT)),'returncode':result.returncode})
        (OUT/'run-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
        if result.returncode: raise SystemExit(f'Inspect retained CDF failure: {directory}')
        if key==8: print(f'Completed CDF setting {setting}, strength {eta}',flush=True)

if __name__=='__main__': main()

"""Run native scattering controls with explicit geometry and retained inputs."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import numpy as np
import openmc
from tritium_beta_transport import beta_spectrum


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def check_result(row):
    if not {'events','inputEV','maxRelativeEnergyResidual','scores','backscatterCountPerPrimary','backscatterCountSE'}<=row.keys():
        raise ValueError('Incomplete native scattering receipt. Do not use a straight-path result here.')
    if row['events']<2 or any(not np.isfinite(row[k]) for k in ('inputEV','maxRelativeEnergyResidual')) or row['inputEV']<=0 or not 0<=row['maxRelativeEnergyResidual']<1e-6:
        raise ValueError('Invalid event count, source energy, or event energy balance.')
    scores=row['scores']
    if len(scores)!=36 or any(not np.isfinite(s[k]) or s[k]<0 for s in scores for k in ('sum','energyRatio','ratioSE')):
        raise ValueError('Invalid deposition scores.')
    if not np.isclose(sum(s['energyRatio'] for s in scores[:33]),1.,atol=1e-6,rtol=0):
        raise ValueError('Deposition and escape do not close.')
    if any(not np.isfinite(row[k]) or row[k]<0 for k in ('backscatterCountPerPrimary','backscatterCountSE')):
        raise ValueError('Invalid backscatter count.')
    for low,high,total in ((0,16,34),(16,32,35)):
        if not np.isclose(sum(s['energyRatio'] for s in scores[low:high]),scores[total]['energyRatio'],rtol=1e-12,atol=1e-15):
            raise ValueError('Depth scores disagree with the material total.')
    return dict(filmFraction=sum(s['energyRatio'] for s in scores[:16]),
        filmSEUpper=scores[34]['ratioSE'],
        backingFraction=sum(s['energyRatio'] for s in scores[16:32]),
        backingSEUpper=scores[35]['ratioSE'],
        escapeFraction=scores[32]['energyRatio'],escapeSE=scores[32]['ratioSE'],
        backscatterCountPerPrimary=row['backscatterCountPerPrimary'],backscatterCountSE=row['backscatterCountSE'])


def prepare(root,output):
    paths=[]
    e,w=beta_spectrum(18590.,192)
    spectrum=output/'beta.txt';np.savetxt(spectrum,np.c_[e,w],fmt='%.17g');paths.append(spectrum)
    for backing in ('copper','stainless316'):
        path=root/f'output/graduate-study-losses-20261130/transport-v2/{backing}-r4-z16-s101/materials.xml';paths.append(path)
        material=next(m for m in openmc.Materials.from_xml(path) if m.name==backing)
        weights={}
        for name,a in material.get_nuclide_atom_densities().items():
            symbol=openmc.data.ATOMIC_SYMBOL[openmc.data.zam(name)[0]]
            weights[symbol]=weights.get(symbol,0)+a*openmc.data.atomic_mass(name)
        total=sum(weights.values());target=output/f'{backing}.txt'
        target.write_text(f'{material.get_mass_density():.17g} {len(weights)}\n'+''.join(f'{s} {v/total:.17g}\n' for s,v in weights.items()));paths.append(target)
    return paths


def run(root,binary,prefix,output):
    root=Path(root).resolve();binary=Path(binary).resolve();prefix=Path(prefix).resolve();output=Path(output).resolve();output.mkdir(exist_ok=False)
    source=Path(__file__).resolve();cpp=source.parent/'geant4-electrons'
    inputs=prepare(root,output)+[source,source.with_name('tritium_beta_transport.py'),binary,cpp/'main.cc',cpp/'CMakeLists.txt',
        root/'docs/requirements/studies/S-02-ELECTRON-SCATTERING.md',prefix/'conda-meta/history']
    env=dict(os.environ,OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
    for key,name in (('G4LEDATA','EMLOW8.8'),('G4ENSDFSTATEDATA','ENSDFSTATE3.0'),('G4PIIDATA','PII1.3')):
        folder=prefix/'share/Geant4/data'/name
        if not folder.is_dir():raise ValueError(f'Missing dataset: {folder}')
        env[key]=str(folder);inputs.extend(p for p in folder.rglob('*') if p.is_file())
    # Pin runtime libraries as well as the executable and data.
    inputs.extend((prefix/'lib').glob('*.dylib'))
    identities={str(p):sha(p) for p in inputs};rows=[]
    cases=[]
    for backing in ('copper','stainless316'):
        for physics in ('option4','livermore'):
            for seed in (707,808):
                for cut,step in ((.1,1.),(.01,1.),(.01,.1)):
                    cases.append(('target',backing,physics,seed,cut,step,20000))
    for physics in ('option4','livermore'):
        for seed in (707,808):cases.append(('beam','copper',physics,seed,.01,.1,20000))
        for backing in ('copper','stainless316'):cases.append(('target',backing,physics,909,.01,.1,80000))
    for mode,backing,physics,seed,cut,step,events in cases:
        name=f'{mode}-{backing}-{physics}-s{seed}-c{cut}-h{step}'
        result=output/f'{name}.json';log=output/f'{name}.log'
        command=[str(binary),mode,str(output/f'{backing}.txt'),str(output/'beta.txt'),'10000',str(events),str(seed),str(cut),str(step),physics,str(result)]
        start=time.monotonic()
        with log.open('w') as stream:
            completed=subprocess.run(['/usr/bin/time','-l',*command],env=env,stdout=stream,stderr=subprocess.STDOUT)
        if completed.returncode:raise RuntimeError(f'Native transport failed: {log}')
        row=json.loads(result.read_text());summary=check_result(row)
        rss=next(int(line.split()[0]) for line in log.read_text().splitlines() if 'maximum resident set size' in line)
        if rss>1.2*1024**3:raise ValueError('Native transport exceeded the memory budget.')
        rows.append(dict(mode=mode,backing=backing,physics=physics,seed=seed,cutUM=cut,stepUM=step,events=events,
            result=str(result),resultSHA256=sha(result),log=str(log),logSHA256=sha(log),elapsedS=time.monotonic()-start,maxRSSBytes=rss,summary=summary))
        print(name,summary,flush=True)
        (output/'progress.json').write_text(json.dumps(rows,indent=2)+'\n')
    for path,digest in identities.items():
        if sha(path)!=digest:raise ValueError(f'Changed input: {path}')
    receipt=dict(qualified=False,appIntegrationAllowed=False,inputSHA256=identities,cases=rows,
        filmDepthEdgesUM=np.linspace(-1,0,17).tolist(),backingDepthEdgesUM=[0.,*np.geomspace(.001*10**(6/16),1000.,16).tolist()],
        scope='Uniform film tritium source. Scattering controls and recipient depth. External beam results are screening checks only. Physics-list differences are not independent experimental validation.')
    (output/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')


if __name__=='__main__':run(*sys.argv[1:])

"""Sample grazing source directions with the exact source-strength correction."""
from concurrent.futures import ProcessPoolExecutor
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import numpy as np
import openmc
from current_activation_spectra import ROOT, STACK, XS, prepare, summarize, verify, sha

EDGES = np.array([-1., -.1, -.01, -.001, -.0001, -.00001, 0., .00001, .0001, .001, .01, .1, 1.])


def stratify(sources):
    result, original = [], []
    for source in sources:
        if not isinstance(source, openmc.IndependentSource) or not isinstance(source.angle, openmc.stats.Isotropic):
            raise ValueError('Require the retained independent isotropic source.')
        original.append(source.strength)
        for low, high in zip(EDGES, EDGES[1:]):
            result.append(openmc.IndependentSource(space=source.space, energy=source.energy, particle=source.particle,
                angle=openmc.stats.PolarAzimuthal(mu=openmc.stats.Uniform(low, high), phi=openmc.stats.Uniform(0., 2*np.pi)),
                strength=source.strength*(high-low)/2))
    strengths = np.array([s.strength for s in result])
    expected = np.array(original)[:, None]*np.diff(EDGES)[None, :]/2
    if not np.allclose(strengths.reshape(expected.shape), expected, rtol=1e-14, atol=0):
        raise ValueError('Physical source strengths changed.')
    return result


def worker(task):
    backing, depth, refinement, particles, seed, output = task
    folder = Path(output)/f'{backing}-d{depth}-e{refinement}-s{seed}'
    start = time.monotonic()
    meta = prepare(backing, depth, refinement, particles, seed, folder)
    model = openmc.Model.from_xml(*(folder/f'{n}.xml' for n in ('geometry', 'materials', 'settings', 'tallies')))
    old_strengths = [s.strength for s in model.settings.source]
    model.settings.source = stratify(model.settings.source)
    model.settings.uniform_source_sampling = True
    model.settings.output = {'tallies': False}
    model.export_to_xml(folder)
    meta.update(angularSampling='uniform source strata with physical strength weights', muEdges=EDGES.tolist(),
        originalStrengths=old_strengths, physicalStrengthSum=sum(old_strengths), strataCount=len(model.settings.source),
        sourceWeightRange=[s.strength*len(model.settings.source)/sum(old_strengths) for s in (min(model.settings.source, key=lambda s:s.strength), max(model.settings.source, key=lambda s:s.strength))])
    meta['inputSHA256'] = {p: sha(p) for p in meta['inputSHA256']}
    (folder/'spectrum-input.json').write_text(json.dumps(meta, indent=2)+'\n')
    environment = dict(os.environ, OPENMC_CROSS_SECTIONS=str(XS), OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1')
    with (folder/'native.log').open('w') as log:
        subprocess.run([str(STACK/'cardinal/install/bin/openmc'), '-s', '1'], cwd=folder, env=environment,
            stdout=log, stderr=subprocess.STDOUT, check=True)
    result = summarize(folder, meta)
    record = dict(backing=backing, depth=depth, energyRefinement=refinement, seed=seed, result=str(folder/'spectrum.json'),
        resultSHA256=sha(folder/'spectrum.json'), elapsedS=time.monotonic()-start,
        integralPassed=result['integralPassed'], emptyBinCount=result['emptyBinCount'])
    print(backing, depth, seed, 'integral', result['integralPassed'], flush=True)
    return record


def main(parent, output):
    parent, output = Path(parent).resolve(), Path(output).resolve()
    previous = json.loads((parent/'campaign.json').read_text())
    audit = json.loads((parent/'audit.json').read_text())
    if not previous['complete'] or audit['status'] != 'DIAGNOSTIC_LIMIT':
        raise ValueError('Retain the complete failed analogue precision campaign.')
    verify(previous['dependencies']); verify(audit['sha256'])
    weighting = STACK/'cardinal/contrib/openmc/src/source.cpp'
    paths = [Path(__file__), Path(__file__).with_name('current_activation_spectra.py'),
        parent/'campaign.json', parent/'audit.json', weighting,
        ROOT/'docs/requirements/studies/S-02-ANGULAR-STRATIFIED-SPECTRA.md']
    dependencies = dict(previous['dependencies']); dependencies.update({str(p): sha(p) for p in paths})
    output.mkdir(exist_ok=False)
    record = dict(status='RUNNING', complete=False, qualified=False, appIntegrationAllowed=False,
        analogueParent=str(parent), dependencies=dependencies, runs=[])
    path = output/'campaign.json'
    path.write_text(json.dumps(record, indent=2)+'\n')
    tasks = [(b, d, e, p, s, str(output)) for b in ('copper', 'stainless316')
        for d, e, p in ((8, 1, 25000), (16, 2, 50000)) for s in (101, 202)]
    with ProcessPoolExecutor(max_workers=2) as pool:
        for row in pool.map(worker, tasks):
            record['runs'].append(row); path.write_text(json.dumps(record, indent=2)+'\n')
    verify(dependencies)
    record.update(status='SAMPLED_NOT_QUALIFIED', complete=True)
    path.write_text(json.dumps(record, indent=2)+'\n')


if __name__ == '__main__':
    main(*sys.argv[1:])

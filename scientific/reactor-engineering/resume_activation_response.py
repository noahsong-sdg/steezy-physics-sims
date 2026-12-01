"""Continue retained fixed-source histories without changing physical inputs."""
from copy import deepcopy
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
import numpy as np
import openmc
from activation_response_closure import ROOT, STACK, XS, summarize, sha, verify


def advance(parent, folder, batches, *, restart=True, particles=None):
    parent, folder = Path(parent).resolve(), Path(folder).resolve()
    meta = json.loads((parent/'input.json').read_text())
    verify(meta['inputs']); verify(meta['dependencies'])
    raw = parent/f"statepoint.{meta['batches']}.h5"
    if restart:
        result = json.loads((parent/'result.json').read_text())
        if sha(raw) != result['rawSHA256'] or batches <= meta['batches'] or particles is not None:
            raise ValueError('Require unchanged parent histories and a later batch count.')
        with openmc.StatePoint(raw) as state:
            if state.n_realizations != meta['batches'] or state.current_batch != meta['batches'] or state.n_particles != meta['particlesPerBatch'] or state.seed != meta['seed']:
                raise ValueError('The parent statepoint does not match its history receipt.')
    folder.mkdir(exist_ok=False)
    for name in ('geometry', 'materials', 'tallies', 'settings'):
        shutil.copyfile(parent/f'{name}.xml', folder/f'{name}.xml')
    settings = ET.parse(folder/'settings.xml')
    settings.find('batches').text = str(batches)
    settings.find('state_point/batches').text = str(batches)
    if particles is not None:
        settings.find('particles').text = str(particles)
        meta['particlesPerBatch'] = particles
    settings.write(folder/'settings.xml')
    meta['batches'] = batches
    meta['inputs'] = {str(folder/f'{n}.xml'): sha(folder/f'{n}.xml') for n in ('geometry', 'materials', 'settings', 'tallies')}
    if restart:
        meta['dependencies'].update({str(raw): sha(raw), str(parent/'result.json'): sha(parent/'result.json')})
    (folder/'input.json').write_text(json.dumps(meta, indent=2)+'\n')
    environment = dict(os.environ, OPENMC_CROSS_SECTIONS=str(XS), OMP_NUM_THREADS='1',
        OPENBLAS_NUM_THREADS='1', FI_PROVIDER='tcp;ofi_rxm', FI_TCP_IFACE='en0')
    command = [str(STACK/'cardinal/install/bin/openmc')]
    if restart:
        command += ['-r', str(raw)]
    with (folder/'native.log').open('w') as stream:
        subprocess.run(command, cwd=folder, env=environment, stdout=stream, stderr=subprocess.STDOUT, check=True)
    return summarize(folder, meta)


def pilot(folder):
    folder = Path(folder).resolve(); folder.mkdir(exist_ok=False)
    parent = ROOT/'output/graduate-activation-response-extension-20261130/copper-d16-s505-windows'
    dependencies = {str(p): sha(p) for p in (Path(__file__), parent/'input.json',
        ROOT/'docs/requirements/studies/S-02-RESPONSE-RESTART.md', STACK/'cardinal/contrib/openmc/src/state_point.cpp')}
    first = advance(parent, folder/'first', 8, restart=False, particles=200)
    continued = advance(folder/'first', folder/'continued', 16)
    fresh = advance(parent, folder/'fresh', 16, restart=False, particles=200)
    passed = all(np.array_equal(continued[k], fresh[k]) for k in ('direct', 'directSE', 'response', 'responseSE'))
    with openmc.StatePoint(folder/'continued/statepoint.16.h5') as a, openmc.StatePoint(folder/'fresh/statepoint.16.h5') as b:
        for name in ('direct', 'film (n,gamma) response', 'film (n,2n) response', 'backing (n,gamma) response', 'backing (n,2n) response'):
            for value in ('sum', 'sum_sq'):
                passed &= np.array_equal(getattr(a.get_tally(name=name), value), getattr(b.get_tally(name=name), value))
    verify(dependencies)
    result = dict(passed=bool(passed), qualified=False, appIntegrationAllowed=False, dependencies=dependencies,
        runs={str(folder/n/'result.json'): sha(folder/n/'result.json') for n in ('first', 'continued', 'fresh')})
    (folder/'restart-audit.json').write_text(json.dumps(result, indent=2)+'\n')
    if not passed:
        raise ValueError('Restart differs from uninterrupted transport.')
    print('RESTART_REPRODUCTION_PASS', flush=True)


if __name__ == '__main__':
    pilot(sys.argv[1])

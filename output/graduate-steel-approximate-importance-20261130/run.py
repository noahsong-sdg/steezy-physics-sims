"""Run the separately declared approximate-importance experiment."""
from pathlib import Path
import json
import os
import re
import subprocess
import sys
import time
import numpy as np
import openmc

root = Path(__file__).resolve().parents[2]
out = Path(__file__).resolve().parent
sys.path.insert(0, str(root/'scientific/reactor-engineering'))
from official_fng import sha
from steel_fast_importance import load_multigroup_model
from steel_forward_response import normalized_sources
from steel_normalized_importance import detector_sources
from steel_multigroup_balance import require_balanced_library
from steel_cadis_pilot import window_coverage
from steel_cadis_transport import prepare
from steel_precision import report
from published import XS

assert not (out/'campaign.json').exists(), 'Preserve the retained campaign.'
forward = root/'output/graduate-steel-candidate-forward-20261130'
forward_path = forward/'campaign.json'
forward_record = json.loads(forward_path.read_text())
response_path = root/'output/graduate-steel-iteration-blocks-20261130/campaign.json'
responses = json.loads(response_path.read_text())
assert forward_record['status'] == 'complete'
assert forward_record['cellOrder'] == responses['cellOrder']
assert forward_record['foilOrder'] == responses['foilOrder']
fluxes = []
inputs = [Path(__file__), forward_path, response_path,
          root/'docs/requirements/studies/S-02-APPROXIMATE-IMPORTANCE.md']
for row in forward_record['runs']:
    path = forward/f"seed-{row['seed']}"/'statepoint.400.h5'
    assert sha(path) == row['statepointSHA256'][str(path)]
    with openmc.StatePoint(path, autolink=False) as state:
        tally = state.get_tally(name='deep_group_flux')
        assert tally.num_realizations == 300
        assert list(tally.find_filter(openmc.CellFilter).bins) == responses['cellOrder']
        fluxes.append(tally.sum.reshape(5, 70)/300)
    inputs.append(path)
assert [row['seed'] for row in forward_record['runs']] == [2601, 2602]
flux = np.mean(fluxes, axis=0)
coefficients, rates = normalized_sources(flux, responses['groupAverageResponses'])
model_path = root/'output/graduate-steel-full-energy-20261129/model.xml'
candidate = root/'output/graduate-steel-mgxs-generation-20261130/candidate-mgxs.h5'
assert sha(candidate) == forward_record['inputSHA256'][str(candidate)]
model = load_multigroup_model(model_path)
model.materials.cross_sections = candidate
balance = require_balanced_library(candidate)
cells = model.geometry.get_all_cells()
edges = np.asarray(openmc.mgxs.GROUP_STRUCTURES['CASMO-70'])
sources, scale = detector_sources([cells[c] for c in responses['cellOrder']], edges, coefficients)
for generator in model.settings.weight_window_generators:
    generator.targets = None
model.settings.random_ray['adjoint'] = True
model.settings.random_ray['adjoint_source'] = sources
model.settings.particles = 5000
model.settings.batches = 20
model.settings.inactive = 10
model.settings.seed = 2601
model.settings.statepoint = {'batches': [20]}
pilot = out/'pilot'
pilot.mkdir()
model.export_to_xml(pilot)
saved = openmc.Settings.from_xml(pilot/'settings.xml').random_ray['adjoint_source']
restored = np.array([s.strength*np.asarray(s.energy.p) for s in saved])*scale
np.testing.assert_allclose(restored, coefficients, rtol=1e-13, atol=0)
np.testing.assert_allclose((restored*flux).sum(axis=1), 4, rtol=1e-13)
binary = Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
inputs += [model_path, candidate, binary, *pilot.glob('*.xml')]
inputs += [root/'scientific/reactor-engineering'/name for name in [
    'steel_forward_response.py', 'steel_normalized_importance.py', 'steel_fast_importance.py',
    'steel_multigroup_balance.py', 'steel_cadis_pilot.py', 'steel_cadis_transport.py', 'steel_precision.py']]
record = dict(status='prepared', qualified=False, appIntegrationAllowed=False,
              previousForwardScreenPassed=forward_record['combinedScreenPassed'],
              pooledFlux=flux.tolist(), coefficients=coefficients.tolist(),
              responseDenominators=rates.tolist(), commonSourceScale=scale,
              cellOrder=responses['cellOrder'], foilOrder=responses['foilOrder'],
              multigroupBalance=balance, inputSHA256={str(p): sha(p) for p in inputs}, runs=[])
def save():
    (out/'campaign.json').write_text(json.dumps(record, indent=2, allow_nan=False)+'\n')
save()
env = dict(os.environ, FI_PROVIDER='tcp', OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1',
           OPENMC_CROSS_SECTIONS=str(XS))


def native(directory, log_name):
    start = time.monotonic()
    with (directory/log_name).open('x') as log:
        result = subprocess.run(['/usr/bin/time', '-l', str(binary), '-s', '1'],
                                cwd=directory, env=env, stdout=log,
                                stderr=subprocess.STDOUT, timeout=120)
    text = (directory/log_name).read_text()
    return dict(nativeExitCode=result.returncode, wallTimeS=time.monotonic()-start,
                maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size', text).group(1)),
                logSHA256=sha(directory/log_name))


try:
    result = native(pilot, 'native.log')
    record['pilot'] = result
    save()
    assert result['nativeExitCode'] == 0
    coverage = window_coverage(openmc.WeightWindowsList.from_hdf5(pilot/'weight_windows.h5'))
    record['coverage'] = coverage
    save()
    assert coverage['usable']
    pilot_record = dict(status='complete', qualified=False, appIntegrationAllowed=False,
                        inputSHA256=record['inputSHA256'], coverage=coverage,
                        weightWindowsSHA256=sha(pilot/'weight_windows.h5'))
    (pilot/'pilot.json').write_text(json.dumps(pilot_record, indent=2)+'\n')
    directories = []
    for seed in [2701, 2801]:
        directory = out/f'ce-{seed}'
        prepare(root/'output/graduate-steel-full-energy-ce-2701', pilot, directory, 2500, seed, 12)
        settings = openmc.Settings.from_xml(directory/'settings.xml')
        for window in settings.weight_windows:
            window.weight_cutoff = 0.
        settings.export_to_xml(directory/'settings.xml')
        manifest_path = directory/'official-model.json'
        manifest = json.loads(manifest_path.read_text())
        manifest['appIntegrationAllowed'] = False
        manifest['splitControls']['weightCutoff'] = 0.
        manifest['changes'].append('Isolated approximate response importance; zero window weight cutoff')
        manifest['xmlSHA256']['settings.xml'] = sha(directory/'settings.xml')
        manifest['inputSHA256'][str(Path(__file__))] = sha(__file__)
        manifest_path.write_text(json.dumps(manifest, indent=2)+'\n')
        result = native(directory, 'run.log')
        record['runs'].append(dict(seed=seed, **result))
        save()
        assert result['nativeExitCode'] == 0
        directories.append(directory)
    precision = report(root/'output/physics-validation-followup/official-fng-str/fng_str',
                       directories, out/'precision.json')
    record.update(status='complete', deepPrecisionScreenPassed=precision['deepPrecisionScreenPassed'],
                  precisionSHA256=sha(out/'precision.json'))
    save()
    print(json.dumps(dict(status=record['status'], coverage=coverage,
                          deepPrecisionScreenPassed=record['deepPrecisionScreenPassed'], runs=record['runs'])))
except Exception as error:
    record.update(status='failed', error=str(error))
    save()
    raise

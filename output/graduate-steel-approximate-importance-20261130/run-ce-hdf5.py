"""Retain the XML rejection and test the declared controls through HDF5."""
from pathlib import Path
import json
import os
import re
import shutil
import subprocess
import sys
import time
import h5py
import numpy as np
import openmc

root = Path(__file__).resolve().parents[2]
out = Path(__file__).resolve().parent
sys.path.insert(0, str(root/'scientific/reactor-engineering'))
from official_fng import sha
from steel_cadis_transport import prepare
from steel_precision import report
from published import XS

assert not (out/'ce-hdf5-campaign.json').exists()
pilot = out/'pilot'
pilot_record = json.loads((pilot/'pilot.json').read_text())
assert pilot_record['status'] == 'complete' and pilot_record['coverage']['usable']
for path, digest in pilot_record['inputSHA256'].items():
    assert sha(path) == digest, path
original = pilot/'weight_windows.h5'
assert sha(original) == pilot_record['weightWindowsSHA256']
windows_path = out/'sampling-windows.h5'
assert not windows_path.exists()
shutil.copy2(original, windows_path)
with h5py.File(windows_path, 'r+') as handle:
    for group in handle['weight_windows'].values():
        group['max_split'][()] = 2
        group['max_lower_bound_ratio'][()] = 10.
        group['weight_cutoff'][()] = 0.
before = openmc.WeightWindowsList.from_hdf5(original)
after = openmc.WeightWindowsList.from_hdf5(windows_path)
assert len(before) == len(after) > 0
for a, b in zip(before, after):
    for name in ['lower_ww_bounds', 'upper_ww_bounds', 'energy_bounds']:
        np.testing.assert_array_equal(getattr(a, name), getattr(b, name))
    assert a.mesh.to_xml_element().attrib == b.mesh.to_xml_element().attrib
    assert (b.max_split, b.max_lower_bound_ratio, b.weight_cutoff) == (2, 10., 0.)
binary = Path('/Users/noahs/Developer/SALAMANDER/cardinal/install/bin/openmc')
inputs = [Path(__file__), out/'campaign.json', pilot/'pilot.json', windows_path, binary,
          root/'docs/requirements/studies/S-02-APPROXIMATE-IMPORTANCE-HDF5.md']
record = dict(status='prepared', qualified=False, appIntegrationAllowed=False,
              inputSHA256={str(p): sha(p) for p in inputs}, runs=[])
def save():
    (out/'ce-hdf5-campaign.json').write_text(json.dumps(record, indent=2)+'\n')
save()
env = dict(os.environ, FI_PROVIDER='tcp', OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1',
           OPENMC_CROSS_SECTIONS=str(XS))
directories = []
try:
    for seed in [2701, 2801]:
        directory = out/f'ce-hdf5-{seed}'
        prepare(root/'output/graduate-steel-full-energy-ce-2701', pilot, directory, 2500, seed, 12)
        settings = openmc.Settings.from_xml(directory/'settings.xml')
        settings.weight_windows = []
        settings.weight_windows_file = windows_path
        settings.export_to_xml(directory/'settings.xml')
        saved = openmc.Settings.from_xml(directory/'settings.xml')
        assert not saved.weight_windows and Path(saved.weight_windows_file) == windows_path
        manifest_path = directory/'official-model.json'
        manifest = json.loads(manifest_path.read_text())
        manifest['appIntegrationAllowed'] = False
        manifest['splitControls']['weightCutoff'] = 0.
        manifest['changes'].append('Approximate response importance; HDF5 window input with zero cutoff')
        manifest['xmlSHA256']['settings.xml'] = sha(directory/'settings.xml')
        manifest['inputSHA256'].update(record['inputSHA256'])
        manifest_path.write_text(json.dumps(manifest, indent=2)+'\n')
        start = time.monotonic()
        with (directory/'run.log').open('x') as log:
            result = subprocess.run(['/usr/bin/time', '-l', str(binary), '-s', '1'],
                cwd=directory, env=env, stdout=log, stderr=subprocess.STDOUT, timeout=120)
        text = (directory/'run.log').read_text()
        record['runs'].append(dict(seed=seed, nativeExitCode=result.returncode,
            wallTimeS=time.monotonic()-start, logSHA256=sha(directory/'run.log'),
            statepointSHA256=sha(directory/'statepoint.40.h5') if result.returncode == 0 else None,
            maximumResidentSetBytes=int(re.search(r'(\d+)\s+maximum resident set size', text).group(1))))
        save()
        assert result.returncode == 0
        directories.append(directory)
    result = report(root/'output/physics-validation-followup/official-fng-str/fng_str',
                    directories, out/'precision-hdf5.json')
    record.update(status='complete', deepPrecisionScreenPassed=result['deepPrecisionScreenPassed'],
                  precisionSHA256=sha(out/'precision-hdf5.json'))
    save()
    print(json.dumps(record))
except Exception as error:
    record.update(status='failed', error=repr(error))
    save()
    raise

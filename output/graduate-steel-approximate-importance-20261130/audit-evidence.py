"""Check retained inputs, physical invariants, and the negative study result."""
from pathlib import Path
import json
import sys
import h5py
import numpy as np
import openmc
from lxml import etree

root = Path(__file__).resolve().parents[2]
out = Path(__file__).resolve().parent
sys.path.insert(0, str(root/'scientific/reactor-engineering'))
from official_fng import sha

paths = [out/'campaign.json', out/'ce-hdf5-campaign.json', out/'precision-hdf5.json',
         out/'pilot/pilot.json']
verified = {}
for path in paths:
    record = json.loads(path.read_text())
    assert record['qualified'] is False and record['appIntegrationAllowed'] is False
    for name, digest in record['inputSHA256'].items():
        assert sha(name) == digest, name
        verified[name] = digest
    verified[str(path)] = sha(path)
original = out/'pilot/weight_windows.h5'
copied = out/'sampling-windows.h5'
changed = []
with h5py.File(original) as a, h5py.File(copied) as b:
    def visit(name, node):
        other = b[name]
        assert set(node.attrs) == set(other.attrs)
        for key in node.attrs:
            np.testing.assert_array_equal(node.attrs[key], other.attrs[key])
        if isinstance(node, h5py.Group):
            assert set(node) == set(other)
        else:
            assert node.shape == other.shape and node.dtype == other.dtype
            if not np.array_equal(node[()], other[()]):
                expected = {'max_split': 2, 'max_lower_bound_ratio': 10., 'weight_cutoff': 0.}
                assert name.startswith('weight_windows/') and name.split('/')[-1] in expected
                np.testing.assert_array_equal(other[()], expected[name.split('/')[-1]])
                changed.append(name)
    assert set(a) == set(b)
    for key in a.attrs:
        np.testing.assert_array_equal(a.attrs[key], b.attrs[key])
    a.visititems(visit)
assert len(changed) == 3
pilot = json.loads((out/'pilot/pilot.json').read_text())
assert sha(original) == pilot['weightWindowsSHA256']
record = json.loads((out/'campaign.json').read_text())
assert record['previousForwardScreenPassed'] is False
sources = openmc.Settings.from_xml(out/'pilot/settings.xml').random_ray['adjoint_source']
coefficients = np.asarray(record['coefficients'])
restored = np.array([s.strength*np.asarray(s.energy.p) for s in sources])*record['commonSourceScale']
np.testing.assert_allclose(restored, coefficients, rtol=1e-13, atol=0)
np.testing.assert_allclose((restored*np.asarray(record['pooledFlux'])).sum(axis=1), 4, rtol=1e-13)
assert [s.constraints['domain_ids'] for s in sources] == [[c] for c in record['cellOrder']]
assert 'weight_cutoff must be larger than 0' in (out/'ce-2701/run.log').read_text()
baseline = root/'output/graduate-steel-full-energy-ce-2701'
source_xml = lambda p: [etree.tostring(e, method='c14n') for e in etree.parse(p).findall('source')]
campaign = json.loads((out/'ce-hdf5-campaign.json').read_text())
assert campaign['status'] == 'complete'
for row in campaign['runs']:
    directory = out/f"ce-hdf5-{row['seed']}"
    assert row['nativeExitCode'] == 0
    assert sha(directory/'run.log') == row['logSHA256']
    assert sha(directory/'statepoint.40.h5') == row['statepointSHA256']
    for name in ['geometry.xml', 'materials.xml', 'tallies.xml']:
        assert sha(directory/name) == sha(baseline/name)
    assert source_xml(directory/'settings.xml') == source_xml(baseline/'settings.xml')
    settings = openmc.Settings.from_xml(directory/'settings.xml')
    assert not settings.weight_windows and Path(settings.weight_windows_file) == copied
    assert settings.max_history_splits == 12
    assert settings.particles == 2500 and settings.batches == 40
    with openmc.StatePoint(directory/'statepoint.40.h5', autolink=False) as state:
        assert state.seed == row['seed'] and state.n_particles*state.n_batches == 100000
    manifest = json.loads((directory/'official-model.json').read_text())
    for name, digest in manifest['xmlSHA256'].items():
        assert sha(directory/name) == digest
precision = json.loads((out/'precision-hdf5.json').read_text())
assert len(precision['independentSeedChecks']) == 19
assert not precision['deepPrecisionScreenPassed']
summary = []
for row in precision['records']:
    summary.append(dict(seed=row['seed'], positiveResponses=sum(r['calculated'] > 0 for r in row['deep']),
                        precisionPasses=sum(r['calculated'] > 0 and r['relativeMCSE'] is not None and
                            0 < r['relativeMCSE'] <= .1 for r in row['deep']), runtimeS=row['runtimeS']))
result = dict(passed=True, qualified=False, appIntegrationAllowed=False,
              changedWindowDatasets=changed, inputSHA256=verified, records=summary,
              passingPairs=sum(r['passed'] for r in precision['independentSeedChecks']))
result['inputSHA256'][str(Path(__file__))] = sha(__file__)
(out/'evidence-audit.json').write_text(json.dumps(result, indent=2)+'\n')
print(json.dumps({k: v for k, v in result.items() if k != 'inputSHA256'}))

"""Check reaction interpolation and declared variance-reduction boundaries."""
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import tempfile
import json
from activation_response_closure import sha
from audit_activation_response_confirmation import verify_history, verify_statepoint_identity
import numpy as np
import openmc
from activation_response_closure import response_function, windows, prepare, summarize


class ResponseTest(unittest.TestCase):
    def test_union_knots_preserve_thresholds_and_atom_density(self):
        functions = [openmc.data.Tabulated1D([1., 2., 4.], [0., 2., 0.]),
            openmc.data.Tabulated1D([2., 3., 4.], [0., 4., 0.])]
        data = {str(i): SimpleNamespace(reactions={102: SimpleNamespace(xs={'293K': f})}) for i, f in enumerate(functions)}
        material = SimpleNamespace(get_nuclide_atom_densities=lambda: {'0': .2, '1': .3})
        library = SimpleNamespace(get_by_material=lambda n, kind: {'path': n})
        x, y, paths = response_function(material, library, 102, data)
        for energy in (.5, 1., 1.5, 2., 2.5, 3., 3.5, 4., 5.):
            expected = sum(d*f(energy) for d, f in zip((.2, .3), functions) if f.x[0] <= energy <= f.x[-1])
            self.assertAlmostEqual(np.interp(energy, x, y), expected)
        self.assertEqual(set(paths), {'0', '1'})
        self.assertTrue(np.all(np.diff(x) > 0))

    def test_missing_evaluation_and_nonlinear_interpolation_are_rejected(self):
        material = SimpleNamespace(get_nuclide_atom_densities=lambda: {'X': .1})
        with self.assertRaisesRegex(ValueError, 'Missing initial evaluation'):
            response_function(material, SimpleNamespace(get_by_material=lambda *args: None), 102, {})
        f = openmc.data.Tabulated1D([1., 2.], [1., 2.], breakpoints=[2], interpolation=[5])
        cache = {'x': SimpleNamespace(reactions={102: SimpleNamespace(xs={'293K': f})})}
        with self.assertRaisesRegex(ValueError, 'linear reconstructed'):
            response_function(material, SimpleNamespace(get_by_material=lambda *args: {'path': 'x'}), 102, cache)

    def test_moderated_windows_leave_high_energy_source_weights_unrestricted(self):
        w = windows()
        np.testing.assert_allclose(w.energy_bounds, [0., 1e6, 1e9])
        np.testing.assert_allclose(w.lower_ww_bounds.ravel(), [.02, .5])
        np.testing.assert_allclose(w.upper_ww_bounds.ravel(), [.1, 1.5])
        self.assertAlmostEqual((w.lower_ww_bounds.ravel()[1]+w.upper_ww_bounds.ravel()[1])/2, 1.)
        self.assertEqual(w.max_split, 8)
        self.assertEqual(w.max_lower_bound_ratio, 1e8)
        self.assertEqual(w.particle_type, 'neutron')

    def test_extension_exports_declared_counts_and_retains_default_stage(self):
        with tempfile.TemporaryDirectory() as folder:
            for batches in (40, 160, 320, 640):
                path = Path(folder)/str(batches)
                meta = prepare('copper', 16, 505, 10000, 'windows', path, batches=batches)
                settings = openmc.Settings.from_xml(path/'settings.xml')
                self.assertEqual(settings.batches, batches)
                self.assertEqual(settings.statepoint['batches'], [batches])
                self.assertEqual(settings.particles, 10000)
                self.assertEqual(meta['batches'], batches)
                with patch('activation_response_closure.openmc.StatePoint', side_effect=FileNotFoundError) as state:
                    with self.assertRaises(FileNotFoundError):
                        summarize(path, meta)
                    state.assert_called_once_with(path/f'statepoint.{batches}.h5')
        with self.assertRaisesRegex(ValueError, 'declared batch'):
            prepare('copper', 16, 505, 10000, 'windows', Path('/unused'), batches=0)

    def test_stale_history_receipts_cannot_admit_extended_statepoints(self):
        for batches in (40, 160, 320, 640):
            state = SimpleNamespace(n_realizations=batches, current_batch=batches, n_particles=10000, seed=505)
            receipt = dict(batches=batches, particlesPerBatch=10000, seed=505)
            verify_statepoint_identity(state, receipt)
            for key, value in (('batches', 8), ('particlesPerBatch', 5000), ('seed', 606)):
                with self.assertRaisesRegex(ValueError, 'raw statepoint'):
                    verify_statepoint_identity(state, dict(receipt, **{key: value}))

    def test_historical_mapping_requires_original_bytes(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            archive = path/'source.py'; archive.write_text('old source')
            baseline = path/'campaign.json'
            baseline.write_text(json.dumps({'dependencies': {'/original/source.py': sha(archive)}}))
            receipt = {'baseCampaign': str(baseline), 'historicalSources': {
                '/original/source.py': {'path': str(archive), 'sha256': sha(archive)}}}
            verify_history(receipt)
            archive.write_text('changed source')
            with self.assertRaisesRegex(ValueError, 'historical source'):
                verify_history(receipt)
            receipt['historicalSources']['/original/source.py']['sha256'] = sha(archive)
            with self.assertRaisesRegex(ValueError, 'historical source'):
                verify_history(receipt)
        verify_history({})


if __name__ == '__main__':
    unittest.main()

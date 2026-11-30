from pathlib import Path
from types import SimpleNamespace
import tempfile
import unittest
from unittest.mock import patch
from unittest.mock import Mock
import numpy as np
import openmc
from steel_multigroup_balance import scattering_balance, library_balance, require_balanced_library


class ScatteringBalanceTests(unittest.TestCase):
    def test_incoming_rows_and_production_multiplicity(self):
        result = scattering_balance([1., 2.], [.2, .5], [[.4, .8], [.5, 1.]], [[1, 2], [1, 1]])
        self.assertTrue(result['passed'])
        np.testing.assert_allclose(result['scatteringRemoval'], [.8, 1.5])

    def test_missing_scattering_row_is_not_treated_as_absorption(self):
        result = scattering_balance([1., 2.], [.2, .5], [[0, 0], [.5, 1]], [[0, 0], [1, 1]])
        self.assertFalse(result['passed'])
        self.assertEqual(result['failedIncomingGroups'], [0])
        self.assertAlmostEqual(result['relativeResidual'][0], .8)

    def test_zero_production_entries_and_void(self):
        result = scattering_balance([0., 1.], [0., 1.], np.zeros((2, 2)), np.zeros((2, 2)))
        self.assertTrue(result['passed'])
        self.assertFalse(scattering_balance([0.], [1.], [[0.]], [[0.]])['passed'])

    def test_invalid_arrays_and_unassigned_multiplicity(self):
        cases = [([], [], [], []), ([1], [0], [[1, 0]], [[1]]),
                 ([1], [0], [[float('nan')]], [[1]]), ([1], [-1], [[1]], [[1]]),
                 ([1], [0], [[1]], [[0]])]
        for arrays in cases:
            with self.subTest(arrays=arrays), self.assertRaises(ValueError):
                scattering_balance(*arrays)
        for limit in [0, -1, float('nan')]:
            with self.assertRaises(ValueError):scattering_balance([1], [0], [[1]], [[1]], limit)

    @staticmethod
    def write_library(path, missing):
        groups = openmc.mgxs.EnergyGroups([0., 1., 2.])
        data = openmc.XSdata('air', groups)
        data.order = 0
        data.set_total([1., 2.]);data.set_absorption([.2, .5])
        data.set_scatter_matrix(np.array([[[0. if missing else .4], [0. if missing else .8]], [[.5], [1.]]]))
        data.set_multiplicity_matrix([[1., 2.], [1., 1.]])
        library = openmc.MGXSLibrary(groups);library.add_xsdata(data)
        library.export_to_hdf5(path)

    def test_persisted_legacy_library_is_rejected_without_mutation(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)/'mgxs.h5';self.write_library(path, missing=True)
            original = path.read_bytes()
            self.assertFalse(library_balance(path)['passed'])
            with self.assertRaisesRegex(ValueError, 'air.*1 groups'):require_balanced_library(path)
            self.assertEqual(path.read_bytes(), original)
            self.write_library(path, missing=False)
            self.assertTrue(require_balanced_library(path)['passed'])

    def test_importance_run_rejects_bad_library_before_output_or_native_run(self):
        from steel_fast_importance import run
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)/'mgxs.h5';self.write_library(path, missing=True)
            materials = openmc.Materials();materials.cross_sections = str(path)
            model = SimpleNamespace(materials=materials)
            output = Path(temp)/'new'
            with patch('steel_fast_importance.load_multigroup_model', return_value=model), \
                 patch.object(openmc.Model, 'run') as native:
                with self.assertRaisesRegex(ValueError, 'scattering balance failed'):
                    run(temp, output)
                native.assert_not_called()
                self.assertFalse(output.exists())

    def test_response_preparation_rejects_bad_library_before_tally_read(self):
        from steel_response_importance import configure
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)/'mgxs.h5';self.write_library(path, missing=True)
            model = SimpleNamespace(materials=SimpleNamespace(cross_sections=path))
            with patch('steel_response_importance.load_multigroup_model', return_value=model), \
                 patch.object(openmc.Tallies, 'from_xml') as tallies:
                with self.assertRaisesRegex(ValueError, 'scattering balance failed'):
                    configure('unused', 'unused')
                tallies.assert_not_called()

    def test_generation_rejects_bad_export_before_ray_conversion(self):
        from steel_cadis_pilot import run
        import json
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp)/'new';previous = Path.cwd()
            model = SimpleNamespace(settings=SimpleNamespace(source=[]),
                                    convert_to_random_ray=Mock(), run=Mock())
            model.convert_to_multigroup = lambda **kwargs:self.write_library(Path(kwargs['mgxs_path']), missing=True)
            with patch.object(openmc.Model, 'from_xml', return_value=model), \
                 patch('steel_cadis_pilot.sha', return_value='test-input'):
                with self.assertRaisesRegex(ValueError, 'scattering balance failed'):
                    run(temp, output)
            self.assertEqual(Path.cwd(), previous)
            self.assertEqual(json.loads((output/'pilot.json').read_text())['status'], 'failed')
            model.convert_to_random_ray.assert_not_called();model.run.assert_not_called()

    def test_manifest_hashes_referenced_library_after_replacement(self):
        from steel_fast_importance import run
        import hashlib
        import json
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp)/'source';source.mkdir()
            for name in ['model.xml', 'pilot.json']:(source/name).write_text('retained input')
            replacement = Path(temp)/'replacement.h5';self.write_library(replacement, missing=False)
            materials = openmc.Materials();materials.cross_sections = str(replacement)
            model = SimpleNamespace(materials=materials,
                                    settings=SimpleNamespace(weight_window_generators=[SimpleNamespace(mesh=None)]),
                                    export_to_xml=Mock(), run=Mock(side_effect=RuntimeError('stop before transport')))
            previous = Path.cwd();output = Path(temp)/'new'
            with patch('steel_fast_importance.load_multigroup_model', return_value=model), \
                 patch('steel_fast_importance.configure_importance_domain', return_value={}):
                with self.assertRaisesRegex(RuntimeError, 'stop before transport'):run(source, output)
            self.assertEqual(Path.cwd(), previous)
            record = json.loads((output/'pilot.json').read_text())
            self.assertEqual(record['inputSHA256'][str(Path(materials.cross_sections))], hashlib.sha256(replacement.read_bytes()).hexdigest())
            self.assertNotIn(str(source/'mgxs.h5'), record['inputSHA256'])
            self.assertTrue(record['multigroupBalance']['passed'])


if __name__ == '__main__':unittest.main()

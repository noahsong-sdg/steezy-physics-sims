"""Check the fit diagnostic against exact profiles and retained source estimates."""

import unittest
from pathlib import Path

import numpy as np

from analyze_transport import CONVERSION
from export_transport import export
from inspect_transport_fit_regions import inspect


class FitRegionsTest(unittest.TestCase):
    def test_exact_two_path_profile(self):
        profile = np.zeros((24, 7))
        profile[:, 1] = np.arange(24) / 24
        profile[:12, 3] = 1600 - 2 * np.arange(12)
        profile[12:, 3] = 1400 + 2 * np.arange(12, 24)
        record = {
            'run': 'analytic', 'sourceSha256': {},
            'parameters': {'box_lengths_A': [1, 1, 24]},
            'analysis': {'checks': {'retained_failure': False}, 'result': {
                'mean_profile': profile.tolist(), 'one_path_flux_eV_per_ps_A2': 1 / CONVERSION,
                'conductivity_W_per_mK': .5,
            }},
        }
        result = inspect(record)
        self.assertFalse(result['original_checks']['retained_failure'])
        for trim, region in enumerate(result['regions']):
            self.assertAlmostEqual(region['mean_conductivity_W_per_mK'], .5)
            self.assertAlmostEqual(region['relative_change_from_original'], 0)
            for branch in region['branches']:
                self.assertEqual(len(branch['zero_based_indices']), 8 - 2 * trim)
                self.assertAlmostEqual(branch['r_squared'], 1)
        self.assertLess(result['regions'][0]['branches'][0]['slope_K_per_A'], 0)
        self.assertGreater(result['regions'][0]['branches'][1]['slope_K_per_A'], 0)

    def test_original_region_reproduces_completed_estimator(self):
        root = Path(__file__).resolve().parents[2] / 'scientific/antares/runs'
        for name in ['transport-l12-480ps-seed829173',
                     'transport-l24-fixed-width-480ps-seed829173',
                     'transport-l48-fixed-width-480ps-seed829173']:
            with self.subTest(run=name):
                record = export(root / name)
                result = inspect(record)
                self.assertEqual(result['sourceSha256'], record['sourceSha256'])
                self.assertAlmostEqual(result['regions'][0]['relative_change_from_original'], 0)
                for actual, original in zip(result['regions'][0]['branches'],
                                            record['analysis']['result']['branches'], strict=True):
                    self.assertAlmostEqual(actual['slope_K_per_A'], original['slope_K_per_A'])
                    self.assertAlmostEqual(actual['conductivity_W_per_mK'], original['conductivity_W_per_mK'])


if __name__ == '__main__':
    unittest.main()

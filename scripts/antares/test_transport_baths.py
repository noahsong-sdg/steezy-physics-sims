"""Check that small mean differences cannot hide failed bath-control screens."""

import copy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from compare_transport_baths import compare


class BathComparisonTest(unittest.TestCase):
    def records(self):
        root = Path(__file__).resolve().parents[2] / 'web-assets/data'
        return [json.loads((root / f'antares-sic-transport-l12-{suffix}.json').read_text())
                for suffix in ['480ps', 'damping02-480ps', 'delta100-480ps']]

    def test_complete_negative_result_preserves_checks_and_inputs(self):
        with patch('compare_transport_baths.export', side_effect=self.records()):
            result = compare([Path('reference'), Path('damping'), Path('gradient')])
        self.assertFalse(result['passed'])
        self.assertTrue(result['records'][0]['passed'])
        for record in result['records'][1:]:
            self.assertLess(record['symmetric_relative_difference'], .1)
            self.assertFalse(record['passed'])
            self.assertIn('half_stability', record['failed_local_checks'])
            self.assertLess(record['reservoir_slopes_eV_per_ps'][0], 0)
            self.assertGreater(record['reservoir_slopes_eV_per_ps'][1], 0)
            self.assertEqual(len(record['interior_slopes_K_per_A']), 2)

    def test_threshold_applies_even_if_all_local_checks_pass(self):
        records = self.records()
        for record in records:
            record['analysis']['checks'] = dict.fromkeys(record['analysis']['checks'], True)
        records[1]['analysis']['result']['conductivity_W_per_mK'] *= 2
        with patch('compare_transport_baths.export', side_effect=records):
            result = compare([Path('a'), Path('b'), Path('c')])
        self.assertFalse(result['passed'])
        self.assertGreater(result['records'][1]['symmetric_relative_difference'], .1)

    def test_stale_duration_and_confounded_records_are_rejected(self):
        for key, value in [('measurement', 1600000), ('vacancy', {'species': 'C', 'count': 1}),
                           ('reservoir_damping_ps', .1), ('reservoir_width_A', 8.)]:
            records = copy.deepcopy(self.records())
            records[1]['parameters'][key] = value
            with patch('compare_transport_baths.export', side_effect=records):
                with self.assertRaises(ValueError):
                    compare([Path('a'), Path('b'), Path('c')])

    def test_declared_long_study_requires_explicit_duration_and_retains_failures(self):
        records = self.records()
        for record in records:
            record['parameters']['measurement'] = 25600000
        runs = [Path('reference'), Path('damping'), Path('gradient')]
        with patch('compare_transport_baths.export', side_effect=records):
            with self.assertRaises(ValueError):
                compare(runs)
        with patch('compare_transport_baths.export', side_effect=records):
            report = compare(runs, 25600000)
        self.assertEqual(report['measurement_ps'], 1920)
        self.assertEqual(report['measurement_steps'], 25600000)
        self.assertFalse(report['passed'])
        self.assertIn('half_stability', report['records'][1]['failed_local_checks'])
        records[2]['parameters']['measurement'] = 6400000
        with patch('compare_transport_baths.export', side_effect=records):
            with self.assertRaises(ValueError):
                compare(runs, 25600000)

    def test_stale_reference_and_undeclared_duration_are_rejected(self):
        runs = [Path('a'), Path('b'), Path('c')]
        with patch('compare_transport_baths.export', side_effect=self.records()):
            with self.assertRaises(ValueError):
                compare(runs, 25600000)
        for steps in [1600000, 12800000, 25600000.0, True]:
            with self.assertRaises(ValueError):
                compare(runs, steps)


if __name__ == '__main__':
    unittest.main()

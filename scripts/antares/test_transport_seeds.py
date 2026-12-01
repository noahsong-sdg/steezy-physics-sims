"""Check that seed comparisons retain failed screens and reject unmatched records."""

import copy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from compare_transport_seeds import compare


class SeedComparisonTest(unittest.TestCase):
    def records(self):
        root = Path(__file__).resolve().parents[2] / 'web-assets/data'
        reference = json.loads((root / 'antares-sic-transport-l12-480ps.json').read_text())
        repeat = copy.deepcopy(reference)
        repeat['run'] = 'synthetic-repeat'
        repeat['parameters']['seed'] = 929173
        repeat['parameters']['random_seeds'] = {'velocity': 929173, 'hot': 929174, 'cold': 929175}
        repeat['analysis']['result']['conductivity_W_per_mK'] *= 2
        repeat['analysis']['checks']['half_stability'] = False
        return [reference, repeat]

    def test_difference_retains_failures_without_pass_verdict(self):
        records = self.records()
        with patch('compare_transport_seeds.export', side_effect=records):
            report = compare([Path('a'), Path('b')])
        self.assertAlmostEqual(report['symmetric_relative_difference'], 2 / 3)
        self.assertEqual(report['records'][1]['failed_local_checks'], ['half_stability'])
        self.assertEqual(report['records'][1]['sourceSha256'], records[1]['sourceSha256'])
        self.assertNotIn('passed', report)

    def test_shorter_or_confounded_repeat_is_rejected(self):
        for key, value in [('measurement', 1600000), ('seed', 829174),
                           ('vacancy', {'species': 'C'}), ('half_difference', 50),
                           ('reservoir_width_A', 1.), ('random_seeds', {})]:
            records = self.records()
            records[1]['parameters'][key] = value
            with self.subTest(key=key), patch('compare_transport_seeds.export', side_effect=records):
                with self.assertRaises(ValueError):
                    compare([Path('a'), Path('b')])

    def test_nonpositive_estimate_has_no_relative_difference(self):
        records = self.records()
        records[1]['analysis']['result']['conductivity_W_per_mK'] = None
        with patch('compare_transport_seeds.export', side_effect=records):
            report = compare([Path('a'), Path('b')])
        self.assertIsNone(report['symmetric_relative_difference'])


if __name__ == '__main__':
    unittest.main()

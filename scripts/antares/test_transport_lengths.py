"""Check prediction isolation and length-comparison eligibility."""

import copy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from compare_transport_lengths import compare, extrapolate


class LengthPredictionTest(unittest.TestCase):
    def test_known_resistivity_and_reserved_point_isolation(self):
        lengths = [100., 200., 400.]
        values = [1 / (.02 + 10 / length) for length in lengths]
        result = extrapolate(lengths, values)
        self.assertAlmostEqual(result['extrapolated_conductivity_W_per_mK'], 50.)
        self.assertAlmostEqual(result['slope_A_mK_per_W'], 10.)
        self.assertTrue(result['prediction_check_passed'])
        changed = extrapolate(lengths, values[:2] + [values[2] / 2])
        self.assertEqual(result['reserved_prediction_W_per_mK'], changed['reserved_prediction_W_per_mK'])
        self.assertEqual(result['extrapolated_conductivity_W_per_mK'], changed['extrapolated_conductivity_W_per_mK'])
        self.assertFalse(changed['prediction_check_passed'])

    def test_nonphysical_intercept_and_invalid_values_cannot_pass(self):
        result = extrapolate([100., 200., 400.], [10., 30., 40.])
        self.assertFalse(result['positive_intercept'])
        self.assertIsNone(result['extrapolated_conductivity_W_per_mK'])
        self.assertFalse(result['prediction_check_passed'])
        for lengths, values in [([100., 100., 400.], [1., 2., 3.]),
                                ([100., 200., 400.], [1., 0., 3.]),
                                ([100., 200., 400.], [1., float('nan'), 3.])]:
            with self.assertRaises(ValueError):
                extrapolate(lengths, values)

    def records(self):
        source = Path(__file__).resolve().parents[2] / 'web-assets/data/antares-sic-transport-l12-480ps.json'
        original = json.loads(source.read_text())
        records = [copy.deepcopy(original) for _ in range(3)]
        for length, record in zip([12, 24, 48], records):
            record['run'] = f'fixture-L{length}'
            record['parameters']['length'] = length
            record['parameters']['box_lengths_A'][2] = length * 4.4
            record['analysis']['result']['conductivity_W_per_mK'] = 1 / (.02 + 10 / (length * 4.4))
        return records

    def test_failed_screens_and_confounded_settings_reject_comparison(self):
        records = self.records()
        with patch('compare_transport_lengths.export', side_effect=records):
            self.assertTrue(compare([Path('a'), Path('b'), Path('c')])['prediction']['prediction_check_passed'])
        for change in ['failed_screen', 'width', 'duration', 'missing_metadata', 'vacancy']:
            records = self.records()
            p = records[1]['parameters']
            if change == 'failed_screen':
                records[1]['analysis']['checks']['half_stability'] = False
            elif change == 'width':
                p['reservoir_width_A'] *= 2
            elif change == 'duration':
                p['measurement'] //= 4
            elif change == 'vacancy':
                p['vacancy'] = {'species': 'C', 'count': 1}
            else:
                del p['reservoir_damping_ps']
            with patch('compare_transport_lengths.export', side_effect=records):
                with self.assertRaises(ValueError):
                    compare([Path('a'), Path('b'), Path('c')])


if __name__ == '__main__':
    unittest.main()

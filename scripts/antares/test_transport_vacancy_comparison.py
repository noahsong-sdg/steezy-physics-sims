"""Test comparison boundaries without treating synthetic data as a measured defect effect."""

import copy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from compare_transport_vacancy import compare


class VacancyComparisonTest(unittest.TestCase):
    def records(self):
        root = Path(__file__).resolve().parents[2] / 'web-assets/data'
        reference = json.loads((root / 'antares-sic-transport-l12-1920ps.json').read_text())
        defective = copy.deepcopy(reference)
        defective['run'] = 'synthetic-vacancy'
        defective['parameters']['atoms'] = 863
        defective['parameters']['vacancy'] = {
            'species': 'C', 'count': 1, 'original_lattice_sites': 864,
            'fraction_of_original_sites': 1 / 864, 'removed_atom_id': 104,
            'initial_position_A': [1., 2., 3.],
            'selection': 'carbon nearest the first periodic heat-path midpoint',
            'identity_basis': 'initial perfect lattice before atom-ID compaction'}
        for name in ['vacancy-perfect-lattice.data', 'vacancy-initial.data']:
            defective['sourceSha256'][name] = 'a' * 64
        defective['analysis']['result']['conductivity_W_per_mK'] *= .8
        defective['analysis']['checks']['branch_agreement'] = False
        return [reference, defective]

    def test_ratio_retains_failed_branches_without_pass_verdict(self):
        records = self.records()
        with patch('compare_transport_vacancy.export', side_effect=records):
            result = compare([Path('a'), Path('b')])
        self.assertAlmostEqual(result['defective_to_perfect_ratio'], .8)
        self.assertAlmostEqual(result['relative_change'], -.2)
        self.assertEqual(result['records'][1]['failed_local_checks'], ['branch_agreement'])
        self.assertEqual(result['records'][1]['sourceSha256'], records[1]['sourceSha256'])
        self.assertNotIn('passed', result)

    def test_stale_duration_and_confounded_settings_are_rejected(self):
        for key, value in [('measurement', 6400000), ('seed', 929173),
                           ('atoms', 864), ('half_difference', 50), ('reservoir_width_A', 1.)]:
            records = self.records()
            records[1]['parameters'][key] = value
            with self.subTest(key=key), patch('compare_transport_vacancy.export', side_effect=records):
                with self.assertRaises(ValueError):
                    compare([Path('a'), Path('b')])

    def test_missing_or_wrong_vacancy_identity_is_rejected(self):
        for key, value in [('species', 'Si'), ('count', 2), ('fraction_of_original_sites', .1),
                           ('removed_atom_id', True), ('initial_position_A', [float('nan'), 0, 0])]:
            records = self.records()
            records[1]['parameters']['vacancy'][key] = value
            with self.subTest(key=key), patch('compare_transport_vacancy.export', side_effect=records):
                with self.assertRaises(ValueError):
                    compare([Path('a'), Path('b')])
        records = self.records()
        del records[1]['sourceSha256']['vacancy-initial.data']
        with patch('compare_transport_vacancy.export', side_effect=records):
            with self.assertRaises(ValueError):
                compare([Path('a'), Path('b')])

    def test_undefined_conductivity_has_no_ratio(self):
        records = self.records()
        records[1]['analysis']['result']['conductivity_W_per_mK'] = None
        with patch('compare_transport_vacancy.export', side_effect=records):
            self.assertIsNone(compare([Path('a'), Path('b')])['defective_to_perfect_ratio'])


if __name__ == '__main__':
    unittest.main()

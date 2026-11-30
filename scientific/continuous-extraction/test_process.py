"""Check process-account input admission and independent product definitions."""
import copy
import csv
import tempfile
import unittest
from pathlib import Path
from audit_process import OUT, read_rows, separator


class ProcessTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = read_rows(OUT/'separator.csv')

    def test_complete_account_passes(self):
        result = separator(self.rows)
        self.assertTrue(result['checksPassed'])
        self.assertEqual(len(result['refinement']), 66)
        self.assertTrue(all(r['passed'] for r in result['refinement']))

    def test_stale_missing_duplicate_and_nonfinite_rows_fail(self):
        for mode in ['missing', 'duplicate', 'stale', 'nonfinite']:
            rows = copy.deepcopy(self.rows)
            if mode == 'missing':
                rows.pop()
            elif mode == 'duplicate':
                rows[-1] = rows[0]
            elif mode == 'stale':
                rows[0]['case'] = 'old-normalized-study'
            else:
                rows[0]['integrated_purity'] = float('nan')
            with tempfile.TemporaryDirectory() as temp:
                path = Path(temp)/'rows.csv'
                with path.open('w') as stream:
                    writer = csv.DictWriter(stream, fieldnames=rows[0])
                    writer.writeheader()
                    writer.writerows(rows)
                with self.assertRaises(ValueError):
                    read_rows(path)

    def test_wrong_recovery_denominator_is_rejected(self):
        rows = copy.deepcopy(self.rows)
        rows[0]['available_light_recovery'] *= 6/5
        self.assertFalse(separator(rows)['checksPassed'])

    def test_omitted_resistive_energy_is_rejected(self):
        rows = copy.deepcopy(self.rows)
        r = rows[0]
        r['account_j_per_collected_light_atom'] = r['average_drive_w']*r['duration_s']/r['product_light_atoms']
        self.assertFalse(separator(rows)['checksPassed'])


if __name__ == '__main__':
    unittest.main()

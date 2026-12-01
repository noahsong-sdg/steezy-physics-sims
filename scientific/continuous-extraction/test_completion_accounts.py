import csv
import json
from pathlib import Path
import tempfile
import unittest
from audit_completion_accounts import ROOT, load, analyse


class CompletionTests(unittest.TestCase):
    def setUp(self):
        self.path = ROOT/'output/graduate-study-completion-20261130/separator.csv'
        self.rows = load(self.path)
        parent = json.loads((ROOT/'output/graduate-stationary-compatibility-20261130/audit.json').read_text())
        self.stationary = next(r for r in parent['finest'] if r['case'] == [1., 1., 1., 7., 1.])

    def test_all_accounts_and_power_minimum(self):
        result = analyse(self.rows, self.stationary)
        self.assertEqual(len(result['rows']), 36)
        self.assertFalse(result['qualified'])
        for r in result['rows']:
            self.assertLessEqual(r['conditionalMinimumInputW'], r['total_input_w']+1e-9)

    def test_double_counted_power_is_rejected(self):
        self.rows[0]['total_input_w'] += self.rows[0]['ohmic_w']
        with self.assertRaises(ValueError):
            analyse(self.rows, self.stationary)

    def test_stale_missing_duplicate_and_nonfinite_saved_data(self):
        with self.path.open() as stream:
            original = list(csv.reader(stream))
        stale = [r.copy() for r in original]; stale[0][0] = 'old_fixed_torque'
        bad = [r.copy() for r in original]; bad[1][5] = 'nan'
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'rows.csv'
            for rows in (stale, bad, original[:-1], original+[original[1]]):
                with path.open('w') as stream:
                    csv.writer(stream).writerows(rows)
                with self.assertRaises(ValueError):
                    load(path)


if __name__ == '__main__':
    unittest.main()

import csv
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from audit_current_drive import HEADER, OUT, ROOT, analyse, derive, load
import audit_current_refinement as refinement


class CurrentDriveTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = load(OUT/'current.csv')

    def test_current_reconstruction_and_energy_boundary(self):
        row = dict(next(r for r in self.rows if r['current_multiplier'] == 1 and r['wall_strength'] == 0))
        row['remaining_inventory'] = 1.
        row['ion_floor_w_at_1s'] = row['ohmic_w']*.999
        self.assertTrue(derive(row)['supply_not_excluded'])
        row['ion_floor_w_at_1s'] *= 1.01
        self.assertFalse(derive(row)['supply_not_excluded'])
        row['ohmic_w'] *= 2
        with self.assertRaises(ValueError):
            derive(row)

    def test_failed_convergence_stays_failed(self):
        rows = [dict(r) for r in self.rows]
        coarse = next(r for r in rows if r['cells'] == 64)
        coarse['purity'] *= 1.1
        result = analyse(rows)
        self.assertEqual(result['status'], 'CURRENT_DRIVE_NUMERICAL_LIMIT')
        self.assertFalse(result['app_integration_allowed'])

    def test_stale_missing_duplicate_and_nonfinite_persistence(self):
        with (OUT/'current.csv').open() as stream:
            lines = list(csv.reader(stream))
        nonfinite = [r.copy() for r in lines]
        nonfinite[1][HEADER.index('purity')] = 'nan'
        stale = [r.copy() for r in lines]
        stale[0][0] = 'fixed_torque'
        variants = [lines[:-1], lines+[lines[1]], nonfinite, stale, lines+[['1']]]
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'rows.csv'
            for variant in variants:
                with path.open('w') as stream:
                    csv.writer(stream).writerows(variant)
                with self.assertRaises(ValueError):
                    load(path)

    def test_refinement_keeps_failed_time_comparison(self):
        rows = refinement.load(OUT/'refinement.csv')
        result = refinement.analyse(rows)
        self.assertTrue(result['cases'][0]['numerically_passed'])
        self.assertFalse(result['cases'][1]['numerically_passed'])
        self.assertFalse(result['app_integration_allowed'])
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'stale.csv'
            with (OUT/'refinement.csv').open() as stream:
                lines = list(csv.reader(stream))
            lines[1][HEADER.index('steps')] = '2048'
            with path.open('w') as stream:
                csv.writer(stream).writerows(lines)
            with self.assertRaises(ValueError):
                refinement.load(path)

    def test_final_comparisons_preserve_claim_boundary_and_hashes(self):
        for name in ('run.json','refinement-run.json','fine-time.json','matched-space.json'):
            result = json.loads((OUT/name).read_text())
            for path,digest in result['sha256'].items():
                self.assertEqual(hashlib.sha256((ROOT/path).read_bytes()).hexdigest(),digest)
        result = json.loads((OUT/'matched-space.json').read_text())
        self.assertEqual(result['status'],'MATCHED_CURRENT_CANDIDATE_PASS')
        self.assertTrue(result['time_pass'] and result['spatial_pass'] and result['balances_passed'])
        self.assertFalse(result['qualified'])
        self.assertFalse(result['app_integration_allowed'])
        previous = json.loads((OUT/'fine-time.json').read_text())
        self.assertEqual(previous['status'],'FINE_TIME_LIMIT')


if __name__ == '__main__':
    unittest.main()

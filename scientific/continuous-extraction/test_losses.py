import copy
import csv
import unittest
from audit_losses import audit, OUT


class LossTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (OUT/'separator.csv').open() as stream:
            cls.rows = [{k:float(v) for k,v in row.items()} for row in csv.DictReader(stream)]

    def test_complete_study_passes(self):
        self.assertTrue(audit(self.rows)['passed'])

    def test_stale_missing_duplicate_and_nonfinite_rows_fail(self):
        for mode in ['missing','duplicate','stale','nonfinite']:
            rows = copy.deepcopy(self.rows)
            if mode=='missing': rows.pop()
            elif mode=='duplicate': rows[-1]=rows[0]
            elif mode=='stale': rows[0]['wall_strength']=3.
            else: rows[0]['purity']=float('nan')
            with self.assertRaises(ValueError): audit(rows)

    def test_failed_balance_and_changed_zero_wall_control_are_retained(self):
        rows = copy.deepcopy(self.rows);rows[0]['energy_error']=1e-3
        self.assertFalse(audit(rows)['passed'])
        rows = copy.deepcopy(self.rows);rows[0]['purity']*=1.01
        self.assertFalse(audit(rows)['checksPassed'])


if __name__=='__main__': unittest.main()

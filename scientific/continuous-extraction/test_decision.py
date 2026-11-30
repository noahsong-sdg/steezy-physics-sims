import copy
import unittest
from audit_decision import audit,read,OUT,prediction,SOURCE


class DecisionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.rows=read(OUT/'separator.csv')

    def test_complete_account(self):
        report=audit(self.rows)
        self.assertTrue(report['passed'])
        self.assertEqual(report['stationarySupplyFailures'],report['stationaryControls'])

    def test_stale_stationary_formula_fails_when_inventory_changes(self):
        rows=copy.deepcopy(self.rows)
        row=next(r for r in rows if r['wall_strength']==1)
        self.assertNotEqual(row['inventory_change_w'],0)
        row['birth_w']=row['stationary_w']
        with self.assertRaisesRegex(ValueError,'Incorrect birth_w'): audit(rows)

    def test_missing_duplicate_stale_and_nonfinite_fail(self):
        for mode in ['missing','duplicate','stale','nonfinite']:
            rows=copy.deepcopy(self.rows)
            if mode=='missing': rows.pop()
            elif mode=='duplicate': rows[-1]=rows[0]
            elif mode=='stale': rows[0]['fraction']=.03
            else: rows[0]['birth_w']=float('nan')
            with self.assertRaises(ValueError): audit(rows)

    def test_charge_parameters_are_not_identified_by_stationary_power(self):
        source=next(r for r in read(SOURCE/'separator.csv') if r['wall_strength']==0)
        g0=.01/.99;g1=.02/.98
        a=prediction(source,(.01,10000,1.,.1))
        b=prediction(source,(.02,10000*g0/g1,1.,.1*g1/g0))
        for name in ['birth_w','slip_w','partial_input_w','purity','recovery','product_kg_s']:
            self.assertAlmostEqual(a[name],b[name],places=10)


if __name__=='__main__': unittest.main()

import copy
import json
import unittest
from audit_joint_operating import audit,OUT


class JointResultsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.result=json.loads((OUT/'joint-target.json').read_text())

    def test_complete_result_and_exclusions(self):
        result=audit(self.result)
        self.assertTrue(result['verified'])
        self.assertEqual((result['admittedCases'],result['excludedCases']),(18,8))

    def test_missing_duplicate_and_stale_inputs_fail(self):
        for mode in ['missing','duplicate','stale']:
            result=copy.deepcopy(self.result)
            if mode=='missing': result['cases'].pop()
            elif mode=='duplicate': result['cases'][-1]=result['cases'][0]
            else: result['cases'][0]['massFlowKgS']=.07
            with self.assertRaisesRegex(ValueError,'undeclared joint'): audit(result)

    def test_excluded_flow_cannot_acquire_a_temperature_prediction(self):
        result=copy.deepcopy(self.result)
        next(r for r in result['cases'] if r.get('excluded'))['levels']=[]
        with self.assertRaisesRegex(ValueError,'excluded case became'): audit(result)

    def test_changed_refinement_and_physical_admission_fail(self):
        result=copy.deepcopy(self.result);result['cases'][0]['finalDifferenceK']=0.
        with self.assertRaisesRegex(ValueError,'refinement failed'): audit(result)
        result=copy.deepcopy(self.result);result['qualified']=True
        with self.assertRaisesRegex(ValueError,'physical admission'): audit(result)


if __name__=='__main__': unittest.main()

import copy
import json
import unittest
from audit_joint_nuclear import audit,OUT


class JointNuclearResultsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.result=json.loads((OUT/'joint-nuclear.json').read_text())

    def test_complete_study_and_exclusions(self):
        report=audit(self.result)
        self.assertEqual((report['admittedCases'],report['thermalLevels'],report['excludedCases']),(18,36,8))
        self.assertTrue(report['verified'])

    def test_stale_missing_and_duplicate_cases_fail(self):
        for mode in ['missing','duplicate','stale']:
            result=copy.deepcopy(self.result)
            if mode=='missing': result['cases'].pop()
            elif mode=='duplicate': result['cases'][-1]=result['cases'][0]
            else: result['cases'][0]['name']='unknown'
            with self.assertRaisesRegex(ValueError,'stale joint'): audit(result)

    def test_exclusion_and_source_energy_cannot_change_silently(self):
        result=copy.deepcopy(self.result);result['excluded'].pop()
        with self.assertRaisesRegex(ValueError,'exclusions changed'): audit(result)
        result=copy.deepcopy(self.result);result['cases'][0]['levels'][0]['addedEnergyJ']*=2
        with self.assertRaisesRegex(ValueError,'integrated source energy'): audit(result)

    def test_stale_peak_and_physical_admission_fail(self):
        result=copy.deepcopy(self.result);result['cases'][0]['levels'][0]['combinedPeakBracketK'][1]+=1
        with self.assertRaises(AssertionError): audit(result)
        result=copy.deepcopy(self.result);result['qualified']=True
        with self.assertRaisesRegex(ValueError,'physical app'): audit(result)


if __name__=='__main__': unittest.main()

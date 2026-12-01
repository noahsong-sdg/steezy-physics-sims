from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest
from audit_strict_joint import check_case, check_checkpoint, sha


class StrictJointTests(unittest.TestCase):
    def setUp(self):
        self.parent = dict(backing='copper', name='baseline', contactM2KPerW=0,
                           massFlowKgS=.1, conductivityFactor=1, levels=[dict(timesS=[0, 1])])
        self.case = deepcopy(self.parent)
        self.case.update(levels=[dict(radialCells=n, coolantCells=c, maxStepS=t,
            timesS=[0, 1], peakK=[300, 400+d], depositedJ=10, maximumResidualJ=1e-8,
            energyPassed=True) for n, c, t, d in [(128, 64, .000390625, 0), (256, 128, .0001953125, .01)]],
            finalDifferenceK=abs(400.01-400), numericalPassed=True)

    def test_strict_pass_and_retained_numerical_failure(self):
        self.assertTrue(check_case(self.case, self.parent))
        self.case['levels'][1]['peakK'][1] = 400.1
        self.case.update(finalDifferenceK=abs(400.1-400), numericalPassed=False)
        self.assertFalse(check_case(self.case, self.parent))

    def test_old_exploratory_pass_cannot_be_promoted(self):
        self.case['levels'][1]['peakK'][1] = 400.1
        self.case['finalDifferenceK'] = abs(400.1-400)
        with self.assertRaisesRegex(ValueError, 'verdict'):
            check_case(self.case, self.parent)

    def test_missing_level_changed_input_and_bad_ledger_fail(self):
        for mutate in [lambda c: c['levels'].pop(), lambda c: c.update(massFlowKgS=.05),
                       lambda c: c['levels'][0].update(maximumResidualJ=float('nan')),
                       lambda c: c['levels'][0].update(timesS=[0, 2]),
                       lambda c: c['levels'][0].update(peakK=[300])]:
            case = deepcopy(self.case)
            mutate(case)
            with self.assertRaises(ValueError):
                check_case(case, self.parent)

    def test_unrecorded_pre_continuation_level_cannot_be_reused(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)
            (path/'campaign.json').write_text(json.dumps(dict(cases=[])))
            (path/'checkpoint.json').write_text(json.dumps(dict(status='STOPPED_AT_LEVEL_CHECKPOINT',
                campaignSHA256=sha(path/'campaign.json'))))
            self.assertEqual(check_checkpoint(path), {})
            (path/'copper-baseline-128.json').write_text('{}')
            with self.assertRaisesRegex(ValueError, 'unrecorded'):
                check_checkpoint(path)


if __name__ == '__main__':
    unittest.main()

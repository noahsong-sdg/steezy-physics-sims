"""Check complete qualification admission for the extended budget replay."""
import copy
import unittest
from check_three_level_budget_extended import require_replay


class QualificationAdmission(unittest.TestCase):
    def setUp(self):
        self.complete = dict(callCount=244, passingCalls=244,
                             calls=[dict(passed=True, comparisonPassed=True) for _ in range(244)],
                             physicalValidation=False, appIntegrationAllowed=False)

    def test_requires_all_retained_calls_and_bounded_claims(self):
        require_replay(self.complete)
        for changes in [dict(callCount=243), dict(passingCalls=243),
                        dict(calls=self.complete['calls'][:-1]), dict(physicalValidation=True),
                        dict(appIntegrationAllowed=True), dict(physicalValidation=None)]:
            with self.subTest(changes=list(changes)):
                with self.assertRaises(ValueError):
                    require_replay(dict(self.complete, **changes))

    def test_rejects_stale_counts_that_hide_a_failed_call(self):
        for field in ('passed', 'comparisonPassed'):
            stale = copy.deepcopy(self.complete)
            stale['calls'][-1][field] = False
            with self.subTest(field=field):
                with self.assertRaises(ValueError):
                    require_replay(stale)


if __name__ == '__main__':
    unittest.main()

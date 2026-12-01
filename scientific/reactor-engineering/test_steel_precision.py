import unittest
from steel_precision import seed_checks


def row(mean=1., se=.01, relative=.01):
    return dict(cell=308,foil='al27',calculated=mean,calculatedSE=se,relativeMCSE=relative)


class PrecisionTests(unittest.TestCase):
    def test_two_zero_scores_cannot_pass_precision(self):
        result=seed_checks([row(0,0,None)],[row(0,0,None)])[0]
        self.assertTrue(result['fiveSEConsistencyPassed'])
        self.assertFalse(result['passed'])

    def test_consistent_but_noisy_seeds_are_not_precise(self):
        self.assertFalse(seed_checks([row(1,.5,.5)],[row(1.1,.5,.45)])[0]['passed'])

    def test_precision_requires_independent_seed_consistency(self):
        self.assertTrue(seed_checks([row()],[row(1.01)])[0]['passed'])
        self.assertFalse(seed_checks([row()],[row(2)])[0]['passed'])

    def test_response_identity_must_match(self):
        other=row();other['cell']=331
        with self.assertRaises(ValueError):seed_checks([row()],[other])


if __name__=='__main__':unittest.main()

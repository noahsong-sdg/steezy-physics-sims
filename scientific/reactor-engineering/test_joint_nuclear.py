import unittest
import numpy as np
from joint_nuclear import envelope,validate_identities


class JointNuclearTests(unittest.TestCase):
    def test_secondary_budget_is_repeated_per_bin_without_hiding_overcount(self):
        rows=[dict(seed=seed,neutronW=[[1.,2.]],neutronSEW=[[.2,.4]],
            otherTotalW=3.,otherTotalConservativeSEW=.6) for seed in [101,202]]
        expected=np.array([[1.,2.]])+5*np.array([[.2,.4]])/np.sqrt(2)+3+5*.6/np.sqrt(2)
        np.testing.assert_allclose(envelope(rows),expected,rtol=1e-14,atol=0)
        self.assertGreater(envelope(rows).sum(),6.)

    def test_missing_duplicate_seeds_and_stale_dependencies_fail(self):
        with self.assertRaisesRegex(ValueError,'both fine'): envelope([])
        with self.assertRaisesRegex(ValueError,'both fine'): envelope([dict(seed=101),dict(seed=101)])
        with self.assertRaisesRegex(ValueError,'Changed study identity'):
            validate_identities({__file__:'stale'})


if __name__=='__main__': unittest.main()

"""Analytic controls for the independent continuum equations."""
import unittest
import numpy as np
from audit_steady import continuum

class ContinuumControls(unittest.TestCase):
    def test_zero_rotation_has_uniform_density_and_half_recovery(self):
        for tau in (.05,.5,5.):
            values,balance,_=continuum(tau,65,1e-9,omega=0.)
            np.testing.assert_allclose(values,[.0759,.5,.5/tau],rtol=1e-11,atol=1e-13)
            self.assertLess(balance,1e-11)

    def test_equal_masses_cannot_change_product_composition(self):
        values,balance,_=continuum(.5,65,1e-9,masses=(6,6))
        self.assertAlmostEqual(values[0],.0759,places=12)
        self.assertLess(balance,1e-8)

if __name__=='__main__':unittest.main()

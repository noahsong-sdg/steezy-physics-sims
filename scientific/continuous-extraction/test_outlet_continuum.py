"""Analytic and independent-limit controls for removal-region collocation."""
import itertools
import unittest
import numpy as np
from audit_steady import continuum as uniform
from outlet_continuum import continuum

class OutletContinuumControls(unittest.TestCase):
    def test_zero_rotation_preserves_composition_and_total_balance(self):
        for tau,width in itertools.product((.05,.5,5.),(.125,.25,.5)):
            values,diagnostics=continuum(tau,width,33,1e-9,omega=0.)
            self.assertAlmostEqual(values[0],.0759,places=11)
            if width==.5:
                np.testing.assert_allclose(values[1:3],[.5,.5/tau],rtol=1e-9,atol=1e-12)
            self.assertLess(diagnostics['species_balance'],1e-8)
            self.assertLess(diagnostics['boundary_residual'],1e-8)

    def test_uniform_limit_matches_separate_independent_solver(self):
        for tau in (.05,.5,5.):
            values,_=continuum(tau,.5,65,1e-9)
            reference,_,_=uniform(tau,129,1e-9)
            np.testing.assert_allclose(values[:3],reference,rtol=1e-8)
            self.assertAlmostEqual(values[3],1.,places=8)

    def test_equal_masses_cannot_separate_species(self):
        values,_=continuum(.05,.125,65,1e-9,masses=(6,6))
        self.assertAlmostEqual(values[0],.0759,places=11)

    def test_wall_capture_preserves_zero_rotation_composition_and_balance(self):
        values,d=continuum(.5,.125,65,1e-9,omega=0.,wall_tau=1.)
        self.assertAlmostEqual(values[0],.0759,places=11)
        self.assertAlmostEqual(d['wall_fraction'],d['wall_light_fraction'],places=10)
        self.assertGreater(d['wall_fraction'],0.)
        self.assertLess(d['wall_fraction'],1.)
        self.assertLess(d['species_balance'],1e-8)
        self.assertLess(d['boundary_residual'],1e-8)
        for strength in (-1.,float('nan')):
            with self.assertRaises(ValueError):continuum(.5,.125,33,1e-9,wall_tau=strength)

    def test_undeclared_settings_fail(self):
        for tau,width in ((0,.125),(.5,0),(.5,.1),(float('nan'),.5)):
            with self.assertRaises(ValueError):continuum(tau,width,33,1e-9)

if __name__=='__main__':unittest.main()

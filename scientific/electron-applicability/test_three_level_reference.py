"""Independent limiting-case and normalization controls for multilevel transfer."""
import unittest
import numpy as np
from check_three_level_reference import (WEIGHTS,ENERGIES,LINES,populations,
    reference_depths,grey_boundary_weights,boundary_weights,collision_edges,solve_case)
from check_slab_escape import reference


class ThreeLevelReference(unittest.TestCase):
    def test_uniform_grey_boundary_kernel(self):
        depths=np.array([.1,.2,.3,.4])
        left,right=grey_boundary_weights(depths)
        self.assertAlmostEqual(float(sum(left+right))/(2*sum(depths)),reference(1,'grey'),places=13)
        self.assertTrue(np.all(left>0))
        self.assertTrue(np.all(right>0))

    def test_gaussian_boundary_normalization(self):
        left,right=boundary_weights(np.full(8,1/8))
        self.assertAlmostEqual(float(sum(left+right)),reference(1,'gaussian'),places=9)

    def test_line_depth_scaling(self):
        np.testing.assert_allclose(reference_depths(7),[7,7/81,7/18],atol=0,rtol=1e-14)

    def test_collision_and_planck_detailed_balance(self):
        for theta in (1.,5.):
            p=WEIGHTS*np.exp(-theta*ENERGIES);p/=sum(p)
            edges=collision_edges(theta,.1)
            np.testing.assert_allclose(p@edges,p*edges.sum(axis=1),atol=1e-15,rtol=1e-13)
            for u,l,a in LINES:
                j=1/np.expm1(theta*(ENERGIES[u]-ENERGIES[l]))
                upward=p[l]*WEIGHTS[u]/WEIGHTS[l]*a*j
                downward=p[u]*a*(1+j)
                self.assertLess(abs(upward/downward-1),1e-13)

    def test_parameter_box_keeps_noninverted_normalized_populations(self):
        p=populations(np.array([[-10.,-10.],[5.,5.],[-10.,5.]]))
        self.assertTrue(np.all(p>0))
        self.assertTrue(np.all(np.diff(p/WEIGHTS,axis=1)<0))
        np.testing.assert_allclose(p.sum(axis=1),1,atol=1e-15,rtol=0)

    def test_previously_failed_low_collision_case(self):
        result=solve_case(.01,1,.001)
        self.assertTrue(result['passed'],result)
        self.assertGreater(result['boundDistance'],1e-4)


if __name__=='__main__':
    unittest.main()

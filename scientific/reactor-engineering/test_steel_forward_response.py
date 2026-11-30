import unittest
import numpy as np
from steel_forward_response import normalized_sources, refinement_checks


class ForwardResponseTests(unittest.TestCase):
    def test_constant_response_and_detector_normalization(self):
        flux=np.array([[1.,2.],[10.,20.]])
        sources,rates=normalized_sources(flux,[[2.,2.],[0.,3.]])
        np.testing.assert_allclose(rates,[[6,6],[60,60]])
        np.testing.assert_allclose(sources[0],10*sources[1])
        np.testing.assert_allclose((sources*flux).sum(axis=1),[2,2])

    def test_response_unit_scaling_cancels(self):
        flux=[[1,2],[3,4]]
        one,_=normalized_sources(flux,[[2,3],[4,5]])
        two,_=normalized_sources(flux,[[20,30],[.4,.5]])
        np.testing.assert_allclose(one,two)

    def test_invalid_or_stale_arrays(self):
        for flux,response in [([[1]],[[1,2]]),([[float('nan')]],[[1]]),
                              ([[-1]],[[1]]),([[0]],[[1]]),([[1]],[[0]]),([],[])]:
            with self.subTest(flux=flux,response=response),self.assertRaises(ValueError):
                normalized_sources(flux,response)

    def test_refinement_is_separate_from_validity(self):
        self.assertTrue(refinement_checks([[1]],[[1.05]])['passed'])
        self.assertFalse(refinement_checks([[1]],[[2]])['passed'])
        for a,b in [([[0]],[[1]]),([[1]],[[float('nan')]]),([[1]],[[1,2]])]:
            with self.assertRaises(ValueError):refinement_checks(a,b)


if __name__=='__main__':unittest.main()

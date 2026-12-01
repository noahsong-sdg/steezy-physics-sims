"""Distinguish representation variation from a changed conserved parent mean."""
import unittest
import numpy as np
from audit_refinement_local_error import decompose


def state(populations,widths):
    result=np.zeros((len(widths),7));result[:,1]=widths;result[:,2:5]=populations
    return result


class LocalDecomposition(unittest.TestCase):
    def test_equal_parent_mean_can_have_nonzero_local_error(self):
        coarse=state([[.6,.3,.1]],[1.])
        fine=state([[.7,.2,.1],[.5,.4,.1]],[.5,.5])
        result=decompose(coarse,fine)
        np.testing.assert_allclose(result['parentMeanTerm'],0,atol=1e-16,rtol=0)
        np.testing.assert_allclose(result['originalLocalL1'],[.1,.1,0],atol=1e-16,rtol=0)
        np.testing.assert_allclose(result['projectionTerm'],result['originalLocalL1'],atol=1e-16,rtol=0)
        self.assertTrue(result['trianglePassed'])

    def test_uniform_shift_and_malformed_mesh(self):
        coarse=state([[.6,.3,.1]],[1.]);fine=state([[.7,.2,.1],[.7,.2,.1]],[.3,.7])
        result=decompose(coarse,fine)
        np.testing.assert_allclose(result['projectionTerm'],0,atol=1e-16,rtol=0)
        np.testing.assert_allclose(result['parentMeanTerm'],result['originalLocalL1'],atol=1e-16,rtol=0)
        self.assertTrue(result['trianglePassed'])
        with self.assertRaises(ValueError):decompose(coarse,fine[:1])
        invalid=fine.copy();invalid[0,2]+=.1
        with self.assertRaises(ValueError):decompose(coarse,invalid)
        parent=state([[.6,.3,.1],[.6,.3,.1]],[.5,.5])
        children=state([[.6,.3,.1]]*4,[.2,.2,.3,.3])
        with self.assertRaisesRegex(ValueError,'nested'):decompose(parent,children)


if __name__=='__main__':unittest.main()

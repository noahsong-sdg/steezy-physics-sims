import unittest
import numpy as np
from steel_iteration_blocks import block_means


class IterationBlockTests(unittest.TestCase):
    def test_unequal_lengths_and_reconstruction(self):
        sums=np.array([[[20.,40.]],[[100.,200.]],[[220.,440.]]])
        blocks,lengths=block_means(sums,[10,30,50])
        np.testing.assert_array_equal(lengths,[10,20,20])
        np.testing.assert_allclose(blocks[:,0,:],[[2,4],[4,8],[6,12]])
        np.testing.assert_allclose(np.cumsum(blocks*lengths[:,None,None],axis=0),sums)

    def test_constant_flux_does_not_depend_on_block_length(self):
        blocks,_=block_means([[[20]],[[60]],[[100]]],[10,30,50])
        np.testing.assert_array_equal(blocks,[[[2]],[[2]],[[2]]])

    def test_unsigned_stale_counts_do_not_wrap(self):
        with self.assertRaises(ValueError):
            block_means([[[1]],[[2]]],np.array([20,10],dtype=np.uint64))

    def test_stale_counts_and_malformed_sums(self):
        for sums,counts in [([[[1]],[[2]]],[10,10]),([[[1]],[[2]]],[20,10]),
                            ([[[1]]],[10.5]),([[[2]],[[1]]],[10,20]),
                            ([[[float('nan')]]],[10]),([[[1]]],[10,20]),
                            ([[[-1]]],[10]),([],[])]:
            with self.subTest(sums=sums,counts=counts),self.assertRaises(ValueError):
                block_means(sums,counts)


if __name__=='__main__':unittest.main()

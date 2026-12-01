import unittest
import numpy as np
from steel_source_normalization import norm_records, unscaled_iterations


class SourceNormalizationTests(unittest.TestCase):
    def test_order_and_single_source_identity(self):
        rows=norm_records('NORM_DIAG,12,2,7,.1,4\nNORM_DIAG,11,3,7,.2,2',11,12)
        self.assertEqual([r['batch'] for r in rows],[11,12])

    def test_invalid_or_stale_records(self):
        base='NORM_DIAG,11,2,7,.1,4'
        for text in ['',base+'\n'+base,base.replace(',2,',',nan,'),
                     base.replace(',.1,',',0,'),base.replace(',.1,',',2,'),
                     base.replace(',4',',-1'),base+',extra']:
            with self.subTest(text=text),self.assertRaises(ValueError):norm_records(text,11,11)
        with self.assertRaises(ValueError):
            norm_records(base+'\nNORM_DIAG,12,2,8,.1,4',11,12)

    def test_direct_scale_removal_and_reconstruction(self):
        spectra=np.array([[[2.,4.]],[[12.,24.]]]);factors=[2.,6.]
        raw=unscaled_iterations(spectra,factors)
        np.testing.assert_array_equal(raw,[[[1,2]],[[2,4]]])
        np.testing.assert_array_equal(raw*np.array(factors)[:,None,None],spectra)

    def test_invalid_scale_inputs(self):
        for spectra,factors in [([[[1]]],[0]),([[[1]]],[float('inf')]),
                                ([[[-1]]],[1]),([[[1]]],[1,2]),([],[])]:
            with self.assertRaises(ValueError):unscaled_iterations(spectra,factors)


if __name__=='__main__':unittest.main()

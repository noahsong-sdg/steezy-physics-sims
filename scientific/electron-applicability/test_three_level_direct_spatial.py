import unittest
import numpy as np
from check_three_level_direct_spatial import compare


class ReplayComparison(unittest.TestCase):
    def setUp(self):
        self.state = np.tile([0., .125, .8, .15, .05, 1., 2.], (8,1))
        self.state[:,0] = np.arange(8)

    def test_population_and_power_are_separate_requirements(self):
        self.assertTrue(compare(self.state,self.state,1.,1.)['comparisonPassed'])
        changed=self.state.copy();changed[3,2]+=.00001;changed[3,3]-=.00001
        self.assertFalse(compare(self.state,changed,1.,1.)['comparisonPassed'])
        self.assertFalse(compare(self.state,self.state,1.,1.001)['comparisonPassed'])

    def test_rejects_changed_mesh_nonfinite_and_invalid_power(self):
        changed=self.state.copy();changed[0,1]+=.001
        with self.assertRaisesRegex(ValueError,'mesh'):
            compare(self.state,changed,1.,1.)
        changed=self.state.copy();changed[0,2]=np.nan
        with self.assertRaisesRegex(ValueError,'Nonfinite'):
            compare(self.state,changed,1.,1.)
        for old,new in [(0.,1.),(1.,np.inf),(1.,-1.)]:
            with self.assertRaisesRegex(ValueError,'power'):
                compare(self.state,self.state,old,new)
        with self.assertRaisesRegex(ValueError,'shape'):
            compare(self.state,self.state[:4],1.,1.)


if __name__=='__main__':
    unittest.main()

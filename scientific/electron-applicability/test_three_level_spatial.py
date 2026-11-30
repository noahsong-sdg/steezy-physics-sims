"""Conservation and local-error controls for nested population refinement."""
import unittest
import numpy as np
from check_three_level_spatial import fractions,split_initial,spatial_difference
from check_three_level_reference import populations


class SpatialTransfer(unittest.TestCase):
    def state(self,cells=8):
        state=np.zeros((cells,7));state[:,0]=np.arange(cells)
        state[:,1]=fractions(1000.,cells)
        variation=np.linspace(0,.01,cells)
        state[:,2:5]=np.column_stack((.8+variation,.15-variation,np.full(cells,.05)))
        scaled=state[:,2:5]/[1.,3.,5.]
        state[:,5:7]=np.log(np.log(scaled[:,:-1]/scaled[:,1:]))
        return state

    def test_split_preserves_each_level_inventory_and_noninversion(self):
        for cells in (8,16,32,64,128,256,512,1024):
            state=self.state(cells)
            initial,error=split_initial(1000.,state)
            self.assertLess(error,1e-12)
            p=populations(initial)
            np.testing.assert_allclose(fractions(1000.,2*cells)@p,state[:,1]@state[:,2:5],atol=1e-14,rtol=0)
            self.assertTrue(np.all(np.diff(p/[1.,3.,5.],axis=1)<0))
        with self.assertRaisesRegex(ValueError,'declared coarse mesh'):
            split_initial(1000.,self.state(2048))
        invalid=self.state();invalid[0,1]+=.001
        with self.assertRaisesRegex(ValueError,'not nested'):
            split_initial(1000.,invalid)

    def test_local_error_cannot_hide_behind_equal_mean(self):
        coarse=self.state();fine=self.state(16)
        fine[:,2:5]=np.repeat(coarse[:,2:5],2,axis=0)
        delta=np.full(16,.001)
        delta[1::2]=-delta[::2]*fine[::2,1]/fine[1::2,1]
        fine[:,2]+=delta;fine[:,3]-=delta
        result=spatial_difference((dict(escaped=1.),coarse),(dict(escaped=1.),fine))
        self.assertLess(max(result['meanPopulationChange']),1e-14)
        self.assertGreater(max(result['volumeL1PopulationChange']),1e-4)
        self.assertFalse(result['passed'])


if __name__=='__main__':
    unittest.main()

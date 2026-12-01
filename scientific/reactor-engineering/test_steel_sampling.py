import unittest
import numpy as np
import openmc
from steel_sampling import depth_factors


class SamplingTests(unittest.TestCase):
    def test_depth_multiplier_preserves_mesh_and_energy_order(self):
        mesh=openmc.RectilinearMesh();mesh.x_grid=[-1,0,1];mesh.y_grid=[0,20,40,60];mesh.z_grid=[-1,1]
        factors=depth_factors(mesh,2,10)
        self.assertEqual(factors.shape,(2,3,1,2))
        np.testing.assert_allclose(factors[0,:,0,0],[1,np.exp(-1),np.exp(-3)])
        np.testing.assert_array_equal(factors[:,:,:,0],factors[:,:,:,1])
        with self.assertRaises(ValueError):depth_factors(mesh,2,0)

    def test_corridor_focus_stops_growing_downstream_and_releases_off_axis(self):
        from steel_sampling_bounded import bounded_factors
        mesh=openmc.RectilinearMesh();mesh.x_grid=[-1,1,99,101];mesh.y_grid=[89,91,129,131];mesh.z_grid=[-1,1]
        factors=bounded_factors(mesh,1,6)
        self.assertAlmostEqual(factors[0,0,0,0],np.exp(-70/6))
        self.assertEqual(factors[0,0,0,0],factors[0,2,0,0])
        self.assertEqual(factors[2,0,0,0],1)


if __name__=='__main__':unittest.main()

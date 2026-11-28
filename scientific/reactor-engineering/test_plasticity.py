import unittest
import numpy as np
from plasticity import update, yield_strength


class PlasticityTests(unittest.TestCase):
    def setUp(self):
        # Synthetic law with an analytic solution, not measured copper/316 data.
        self.material=dict(youngPa=200e9,poisson=.3,expansionPerK=1e-5,
                           hardeningPa=1e9,yieldTableKPa=[[200,200e6],[600,100e6]])

    def step(self, increment, stress=None, plastic=0, delta=0):
        return update(self.material,np.zeros(4) if stress is None else stress,plastic,increment,delta,300)

    def test_elastic_and_free_thermal_expansion(self):
        result=self.step([1e-5,0,0,0])
        self.assertEqual(result['equivalentPlasticStrain'],0)
        np.testing.assert_allclose(self.step([.001,.001,.001,0],delta=100)['stressPa'],0,atol=1e-8)

    def test_hydrostatic_stress_does_not_yield(self):
        result=self.step([.02,.02,.02,0])
        self.assertEqual(result['equivalentPlasticStrain'],0)

    def test_pure_shear_return_and_stored_energy(self):
        result=self.step([0,0,0,.01]);shear=200e9/2.6
        strength=175e6;expected=(np.sqrt(3)*shear*.01-strength)/(3*shear+1e9)
        self.assertAlmostEqual(result['plasticMultiplier'],expected)
        self.assertAlmostEqual(np.sqrt(3)*result['stressPa'][3]/(strength+1e9*expected),1)
        self.assertAlmostEqual(result['hardeningEnergyIncrementJPerM3'],.5e9*expected**2)
        self.assertAlmostEqual(result['plasticDissipationJPerM3'],strength*expected)
        unloaded=self.step([0,0,0,-.00001],result['stressPa'],expected)
        self.assertEqual(unloaded['equivalentPlasticStrain'],expected)

    def test_proportional_loading_step_convergence(self):
        results=[]
        for count in [1,10,100]:
            state=np.zeros(4);plastic=0
            for _ in range(count):
                result=self.step([0,0,0,.01/count],state,plastic)
                state=result['stressPa'];plastic=result['equivalentPlasticStrain']
            results.append(np.r_[state,plastic])
        np.testing.assert_allclose(results[0],results[1],rtol=1e-12,atol=1e-8)
        np.testing.assert_allclose(results[1],results[2],rtol=1e-12,atol=1e-8)

    def test_consistent_tangent_matches_independent_finite_differences(self):
        strain=np.array([.004,-.001,.002,.005]);result=self.step(strain)
        for i in range(4):
            perturb=np.zeros(4);perturb[i]=1e-7
            difference=(self.step(strain+perturb)['stressPa']-self.step(strain-perturb)['stressPa'])/2e-7
            np.testing.assert_allclose(difference,result['tangentPa'][:,i],rtol=1e-7,atol=10)

    def test_reject_invalid_properties_and_extrapolation(self):
        with self.assertRaises(ValueError):yield_strength([[200,2e8],[600,1e8]],601)
        with self.assertRaises(ValueError):yield_strength([[600,2e8],[200,1e8]],300)
        self.material['hardeningPa']=-1
        with self.assertRaises(ValueError):self.step([0,0,0,0])


if __name__=='__main__':unittest.main()

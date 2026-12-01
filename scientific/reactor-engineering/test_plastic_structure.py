import unittest
import numpy as np
from plastic_structure import PlasticStructure


class PlasticStructureTests(unittest.TestCase):
    def model(self,support='back-clamped'):
        material=dict(youngPa=200e9,poisson=.3,expansionPerK=1e-5,
                      hardeningPa=1e9,yieldTableKPa=[[200,10e6],[600,10e6]])
        return PlasticStructure(np.linspace(0,.02,4),np.linspace(0,.002,3),1,
                                dict(film=material,backing=material),support,300)

    def test_uniform_free_expansion_has_no_stress_or_plasticity(self):
        result=self.model('back-roller').solve(np.full((3,2),350))
        self.assertLess(result['maximumVonMisesPa'],1e-5)
        self.assertEqual(result['maximumEquivalentPlasticStrain'],0)

    def test_restrained_cycle_yields_and_retains_residual_stress(self):
        model=self.model();loaded=model.solve(np.full((3,2),350))
        self.assertGreater(loaded['maximumEquivalentPlasticStrain'],0)
        self.assertLess(loaded['relativeFreeForceResidual'],1e-8)
        previous=model.plastic.copy();unloaded=model.solve(np.full((3,2),300))
        self.assertTrue(np.all(model.plastic>=previous))
        self.assertGreater(unloaded['maximumVonMisesPa'],1e5)
        self.assertGreater(loaded['plasticDissipationIncrementJ'],0)

    def test_failed_iteration_or_extrapolation_preserves_accepted_state(self):
        model=self.model();old=model.displacement.copy()
        with self.assertRaises(ValueError):model.solve(np.full((3,2),350),max_iterations=1)
        np.testing.assert_array_equal(model.displacement,old)
        with self.assertRaises(ValueError):model.solve(np.full((3,2),700))
        np.testing.assert_array_equal(model.displacement,old)

    def test_spring_support_has_exact_axisymmetric_energy_and_zero_stiffness_limit(self):
        material=dict(youngPa=200e9,poisson=.3,expansionPerK=1e-5,
                      hardeningPa=1e9,yieldTableKPa=[[200,10e6],[600,10e6]])
        r=np.linspace(0,.02,4);z=np.linspace(0,.002,3);k=1e12
        args=(r,z,1,dict(film=material,backing=material),'back-radial-spring',300)
        model=PlasticStructure(*args,radial_support_pa_per_m=k)
        u=np.zeros(model.mesh.count)
        for a,radius in enumerate(r):u[2*(a*len(z)+len(z)-1)]=radius*.001
        self.assertAlmostEqual(float(u@model.support@u),k*.001**2*np.pi*r[-1]**4/2)
        result=PlasticStructure(*args,radial_support_pa_per_m=0).solve(np.full((3,2),350))
        self.assertLess(result['maximumVonMisesPa'],1e-5)
        with self.assertRaises(ValueError):PlasticStructure(*args,radial_support_pa_per_m=-1)

    def test_full_spring_and_taper_preserve_free_expansion_and_exact_boundary_work(self):
        from scipy.integrate import quad
        material=dict(youngPa=200e9,poisson=.3,expansionPerK=1e-5,
                      hardeningPa=1e9,yieldTableKPa=[[200,10e6],[600,10e6]])
        r=np.linspace(0,.02,4);z=np.linspace(0,.002,3);k=1e13;width=.004
        args=(r,z,1,dict(film=material,backing=material),'back-spring',300)
        model=PlasticStructure(*args,radial_support_pa_per_m=k,axial_support_pa_per_m=k,support_edge_width_m=width)
        u=np.zeros(model.mesh.count)
        for a,radius in enumerate(r):u[2*(a*len(z)+len(z)-1)+1]=radius*.001
        def integrand(radius):
            x=max(0,(radius-(r[-1]-width))/width)
            return k*.001**2*2*np.pi*radius**3*(1-x)**2*(1+2*x)
        expected=quad(integrand,0,r[-1],points=[r[-1]-width],epsabs=1e-14)[0]
        self.assertAlmostEqual(float(u@model.support@u),expected,places=11)
        free=PlasticStructure(*args,radial_support_pa_per_m=0,axial_support_pa_per_m=k)
        self.assertLess(free.solve(np.full((3,2),350))['maximumVonMisesPa'],1e-4)
        with self.assertRaises(ValueError):PlasticStructure(*args,radial_support_pa_per_m=k,axial_support_pa_per_m=0)
        with self.assertRaises(ValueError):PlasticStructure(*args,radial_support_pa_per_m=k,axial_support_pa_per_m=k,support_edge_width_m=.03)


if __name__=='__main__':unittest.main()

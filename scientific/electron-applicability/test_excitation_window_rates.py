"""Check Maxwellian normalization, clipped support, and quadrature consistency."""
import unittest
import json
from pathlib import Path
import tempfile
import numpy as np
from scipy.constants import elementary_charge,electron_mass
from check_excitation_window_rates import rate,close
from verify_excitation_window_rates import integral,verify


class WindowRates(unittest.TestCase):
    def test_constant_cross_section_has_analytic_normalization(self):
        sigma=2e-20; temperature=3.; a=.7; b=15.
        expected=np.sqrt(8*elementary_charge/(np.pi*electron_mass))*sigma*np.sqrt(temperature)*(
            (1+a/temperature)*np.exp(-a/temperature)-(1+b/temperature)*np.exp(-b/temperature))
        for logarithmic in (False,True):
            for adaptive in (False,True):
                self.assertTrue(close(rate([[.1,sigma],[20.,sigma]],temperature,a,b,
                    logarithmic=logarithmic,adaptive=adaptive),expected))

    def test_unequal_grids_and_clipped_endpoints_preserve_linear_function(self):
        coarse=np.array([[1.,2e-20],[4.,5e-20],[20.,21e-20]])
        fine=np.array([[1.,2e-20],[2.,3e-20],[7.,8e-20],[20.,21e-20]])
        for temperature in (.5,20.):
            value=rate(coarse,temperature,1.5,15.)
            self.assertTrue(close(value,rate(fine,temperature,1.5,15.)))
            self.assertTrue(close(value,rate(fine,temperature,1.5,15.,adaptive=True)))
        for a,b,t in ((.5,15.,1.),(1.,21.,1.),(4.,3.,1.),(1.,15.,0.)):
            with self.assertRaises(ValueError):rate(coarse,t,a,b)
        for table in ([[1.,-1.],[2.,1.]],[[2.,1.],[1.,1.]],[[1.,1.],[np.nan,1.]]):
            with self.assertRaises(ValueError):rate(table,1.,1.,2.)


    def test_independent_integrals_and_stale_summary_rejection(self):
        table=np.array([[1.,2e-20],[3.,5e-20],[15.,8e-20]])
        for logarithmic in (False,True):
            for temperature in (.5,20.):
                self.assertTrue(close(integral(table,temperature,1.5,12.,logarithmic),
                    rate(table,temperature,1.5,12.,logarithmic=logarithmic)))
        for count,physical in ((29,False),(30,True)):
            with self.subTest(count=count,physical=physical), tempfile.TemporaryDirectory() as directory:
                base=Path(directory); summary=base/'summary.json'
                summary.write_text(json.dumps(dict(caseCount=count,passingNumericalChecks=count,
                    completeRates=False,sourcesMerged=False,physicalValidation=physical,appIntegrationAllowed=False)))
                with self.assertRaises(AssertionError):
                    verify(summary,base/'missing-private',base/'missing-ccc',base/'missing-nifs')


if __name__=='__main__':
    unittest.main()

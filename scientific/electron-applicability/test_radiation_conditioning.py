"""Independent weighted-ledger controls for the conditioning diagnostic."""
import math
import unittest
from check_radiation_conditioning import audit


class Conditioning(unittest.TestCase):
    def test_weighted_collision_identity_and_budget(self):
        tau,theta,epsilon=100000,1,.001
        q=epsilon/(1-epsilon)/(1-math.exp(-theta))
        widths=[.1,.2,.7]
        coarse=[.1,.4,.52]
        fine=[p+1e-6 for p in coarse]
        def diagnostic(populations):
            return dict(mean_upper=math.fsum(w*p for w,p in zip(widths,populations)),
                        flux=tau*q*math.fsum(w*(math.exp(-theta)*(1-p)-p/3) for w,p in zip(widths,populations)))
        a,b=diagnostic(coarse),diagnostic(fine)
        result=audit(tau,theta,epsilon,a,b)
        self.assertLess(result['fluxIdentityRelativeError'],1e-13)
        self.assertLess(result['fluxChangeIdentityError'],1e-13)
        budget=result['populationChangeForFluxBudget']
        actual=tau*q*(math.exp(-theta)+1/3)*budget
        self.assertAlmostEqual(actual/a['flux'],.001,places=15)

    def test_identical_states_have_zero_change(self):
        d=dict(mean_upper=.1,flux=1.)
        result=audit(1,5,.1,d,d)
        self.assertEqual(result['fluxRelativeChange'],0)
        self.assertEqual(result['predictedFluxRelativeChange'],0)
        self.assertGreater(result['fluxIdentityRelativeError'],.1)


if __name__=='__main__':
    unittest.main()

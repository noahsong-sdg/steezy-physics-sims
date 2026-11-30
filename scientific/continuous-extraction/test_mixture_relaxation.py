"""Independent limiting-case and event-order controls."""
import math
import unittest
from audit_mixture_relaxation import exact, event_order_valid

class MixtureReferenceTests(unittest.TestCase):
    def test_equal_mass_temperature_difference_has_closed_form(self):
        for n in (512,8192):
            for alpha in (1.,2.):
                for time in (0.,1.,5.):
                    result=exact(0,n,alpha,time)
                    difference=1.5*math.exp(-2*time/(alpha+1))
                    self.assertAlmostEqual(result[1]-result[2],difference,places=12)
                    self.assertAlmostEqual(result[1]+result[2],2.5,places=12)

    def test_later_event_count_cannot_decrease(self):
        rows={(0,512,1.,1,t):[count] for t,count in ((0.,0),(1.,100),(5.,90))}
        self.assertFalse(event_order_valid(rows))
        rows[(0,512,1.,1,5.)]=[101]
        self.assertTrue(event_order_valid(rows))

if __name__=='__main__':unittest.main()

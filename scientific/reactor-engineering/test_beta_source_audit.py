"""Test source-distance normalization and backing births."""
import unittest
from audit_beta_source import source_distance


class BetaSourceTest(unittest.TestCase):
    def test_uniform_source_has_zero_distance(self):
        self.assertEqual(source_distance([2,6,0],[1,3,10],[True,True,False])['totalVariation'],0.)

    def test_backing_births_enter_the_source_distance(self):
        result=source_distance([1,3,4],[1,3,10],[True,True,False])
        self.assertEqual(result['totalVariation'],.5);self.assertEqual(result['backingSourceFraction'],.5)

    def test_invalid_source_normalization_is_rejected(self):
        for activity in ([0,0],[-1,2],[float('nan'),2]):
            with self.assertRaises(ValueError):source_distance(activity,[1,1],[True,False])


if __name__=='__main__':unittest.main()

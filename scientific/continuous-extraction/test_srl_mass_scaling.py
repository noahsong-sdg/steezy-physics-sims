import unittest
from srl_mass_scaling import compare, interval, ordinate


class ScalingTests(unittest.TestCase):
    def row(self, center):
        return dict(zeroPixel=100, topPixel=0, maximum=10, centerPixel=center, barPixels=[center-1, center+1])

    def test_exact_anchors_and_mass_scaling(self):
        self.assertEqual(ordinate(100, 100, 0, 10), 0)
        self.assertEqual(ordinate(0, 100, 0, 10), 10)
        result = compare(self.row(80), self.row(60))
        self.assertTrue(result['intervalOverlap'])
        self.assertFalse(result['qualified'])
        self.assertFalse(result['heldOut'])

    def test_disagreement_and_invalid_bars_are_retained(self):
        self.assertFalse(compare(self.row(80), self.row(20))['intervalOverlap'])
        row = self.row(80); row['barPixels'] = [90, 70]
        with self.assertRaises(ValueError):
            interval(row)


if __name__ == '__main__':
    unittest.main()

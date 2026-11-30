"""Synthetic interpolation checks for the bounded resonance comparison."""
import unittest
import numpy as np
from check_lithium_resonance import interpolate


class ResonanceInterpolation(unittest.TestCase):
    def test_exact_nodes_and_constant(self):
        for method in ['log-log', 'linear-linear', 'log-linear']:
            for target in [1., 2., 4.]:
                self.assertAlmostEqual(interpolate([1., 2., 4.], [3., 3., 3.], target, method), 3.)
            self.assertAlmostEqual(interpolate([1., 2., 4.], [3., 3., 3.], 3., method), 3.)

    def test_power_law(self):
        self.assertAlmostEqual(interpolate([1., 4.], [2., 32.], 2., 'log-log'), 8.)
        self.assertAlmostEqual(interpolate([1., 4.], [2., 32.], 2., 'linear-linear'), 12.)
        self.assertAlmostEqual(interpolate([1., 4.], [2., 32.], 2., 'log-linear'), 17.)

    def test_invalid_data_and_no_extrapolation(self):
        for grid, values, target in [([1., 2.], [1., 2.], .5), ([1., 2.], [1., 2.], 3.),
                ([2., 1.], [1., 2.], 1.5), ([1., 2.], [0., 2.], 1.5),
                ([1., 2.], [1., np.nan], 1.5), ([1., 2.], [1., 2.], np.nan),
                ([0., 2.], [1., 2.], 1.5), ([1., 2.], [1.], 1.5)]:
            with self.assertRaises(ValueError): interpolate(grid, values, target, 'log-log')
        with self.assertRaises(ValueError): interpolate([1., 2.], [1., 2.], 1.5, 'unknown')


if __name__ == '__main__':
    unittest.main()

"""Regression checks for the independent Maxwellian quadrature."""
import unittest

import numpy as np
from scipy.constants import Boltzmann as KB, c, h

from check_population_rate_scale import COEFFICIENT, integrate_rate, relative_error


class MaxwellianQuadrature(unittest.TestCase):
    def test_small_positive_integral_retains_relative_accuracy(self):
        # A fixed absolute tolerance previously left this control unresolved.
        temperature = 10000.
        threshold = h*c*100*10000*100
        expected = COEFFICIENT/(2*np.sqrt(temperature))*np.exp(-threshold/(KB*temperature))
        actual = integrate_rate(temperature, 2, 1, threshold)
        self.assertGreater(actual, 0)
        self.assertLess(relative_error(actual, expected), 1e-10)

    def test_downward_rate_scales_with_strength_and_inverse_weight(self):
        base = integrate_rate(3000., 2, 1, 0)
        scaled = integrate_rate(3000., 6, 3, 0)
        self.assertLess(relative_error(base, scaled), 1e-12)


if __name__ == '__main__':
    unittest.main()

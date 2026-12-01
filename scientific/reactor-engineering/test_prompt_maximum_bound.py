import unittest
import numpy as np
from prompt_maximum_bound import temperature_bound


class MaximumBoundTests(unittest.TestCase):
    def test_passive_implicit_system_and_shutdown_stay_below_bound(self):
        capacity = np.array([2., 3.])
        loss = np.array([[4., -4.], [-4., 5.]])
        source = np.array([6., 1.])
        dt = .1
        times = np.arange(21)*dt
        scales = np.r_[np.ones(10), np.zeros(11)]
        bound = temperature_bound(times, scales, max(source/capacity))
        state = np.zeros(2)
        for i in range(20):
            state = np.linalg.solve(np.diag(capacity/dt)+loss, capacity/dt*state+source*scales[i])
            self.assertLessEqual(max(state), bound[i+1]+1e-14)
            self.assertGreaterEqual(min(state), 0)
        self.assertAlmostEqual(bound[-1], 3.)

    def test_stale_histories_and_negative_heating_fail(self):
        for times, scales, rate in [([0, 1], [1], 1), ([0, 0], [1, 1], 1),
                                   ([0, 1], [1, -1], 1), ([0, 1], [1, 1], float('nan'))]:
            with self.assertRaises(ValueError):
                temperature_bound(times, scales, rate)


if __name__ == '__main__':
    unittest.main()

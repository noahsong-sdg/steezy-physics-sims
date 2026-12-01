"""Check matched time blocks with known reservoir slopes and gradients."""
import unittest
import numpy as np
from study_transport_blocks import block_estimates
from analyze_transport import CONVERSION


class BlockStudyTest(unittest.TestCase):
    def records(self):
        steps = np.arange(10000, 80001, 10000)
        energy = np.zeros((81, 9))
        energy[:, 0] = np.arange(0, 80001, 1000)
        energy[:, 4] = -energy[:, 0] * .001
        energy[:, 5] = energy[:, 0] * .001
        energy[:, 6:8] = [1600, 1400]
        profiles = np.zeros((8, 24, 7))
        profiles[:, :, 1] = np.arange(24) / 24
        profiles[:, :12, 3] = 1600 - np.arange(12)
        profiles[:, 12:, 3] = 1400 + np.arange(12)
        return steps, profiles, energy

    def test_known_estimator_and_nonoverlapping_intervals(self):
        steps, profiles, energy = self.records()
        result = block_estimates(steps, profiles, energy, [10, 10, 24], .075, 2)
        self.assertEqual([(b['start_step'], b['end_step']) for b in result['blocks']],
                         [(0, 20000), (20000, 40000), (40000, 60000), (60000, 80000)])
        self.assertAlmostEqual(result['mean_block_conductivity_W_per_mK'], CONVERSION / 15)
        self.assertLess(result['block_standard_error_W_per_mK'], 1e-9)
        self.assertEqual(result['block_duration_ps'], 1.5)

    def test_rejects_incomplete_or_unmatched_records(self):
        steps, profiles, energy = self.records()
        for width in [0, 3, 4]:
            with self.assertRaises(ValueError):
                block_estimates(steps, profiles, energy, [10, 10, 24], .075, width)
        with self.assertRaises(ValueError):
            block_estimates(steps, profiles, energy[1:], [10, 10, 24], .075, 2)


if __name__ == '__main__':
    unittest.main()

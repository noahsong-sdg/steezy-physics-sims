"""Energy-domain controls preserve failures without clamping source values."""
import unittest
import numpy as np
from audit_nifs_threshold import domain


class ThresholdControls(unittest.TestCase):
    def test_separate_sign_domains(self):
        result = domain([1., 2., 3.], [-1., 0., 2.], 2.)
        self.assertEqual(result['negativeBelowThreshold'], 1)
        self.assertEqual(result['negativeInDomain'], 0)
        self.assertEqual(result['firstInDomainEV'], 2.)
        self.assertTrue(result['domainSignPassed'])
        self.assertFalse(domain([1., 2., 3.], [0., -1., 2.], 2.)['domainSignPassed'])

    def test_missing_interval_remains_visible(self):
        self.assertEqual(domain([1., 3.], [-1., 2.], 2.)['unsampledThresholdIntervalEV'], 1.)

    def test_invalid_domains(self):
        for e, s, threshold in [([1.], [1.], 2.), ([2., 1.], [1., 1.], 1.),
                ([1.], [np.nan], 1.), ([0., 1.], [0., 1.], 1.), ([1.], [1.], 0.),
                ([1.], [1.], np.nan), ([1., 2.], [1.], 1.)]:
            with self.assertRaises(ValueError): domain(e, s, threshold)


if __name__ == '__main__':
    unittest.main()

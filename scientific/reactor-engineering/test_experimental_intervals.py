import unittest
from check_experimental_intervals import difference


class ExperimentalIntervalTests(unittest.TestCase):
    def test_reported_rounding_is_distinct_from_a_changed_measurement(self):
        self.assertEqual(difference(7.879e-5,'0.0000788'),'decimal-rounding')
        self.assertEqual(difference(1e-38,'0'),'tiny-table-value-converted-to-zero')
        self.assertEqual(difference(.138,'0.138'),'exact')
        self.assertEqual(difference(.138,'0.149'),'unexplained')


if __name__=='__main__':unittest.main()

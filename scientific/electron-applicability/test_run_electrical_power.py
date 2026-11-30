import unittest
from run_electrical_power import require_tensor_record


class TensorAdmissionTests(unittest.TestCase):
    def test_retained_tensor_status_is_accepted(self):
        require_tensor_record(dict(status='TENSOR_WINDOW_PASS', rows=108, failures=[]))

    def test_stale_or_incomplete_status_is_rejected(self):
        for record in [dict(status='PASS', rows=108, failures=[]),
                       dict(status='TENSOR_WINDOW_PASS', rows=107, failures=[]),
                       dict(status='TENSOR_WINDOW_PASS', rows=108, failures=['failed']), {}]:
            with self.subTest(record=record), self.assertRaises(ValueError):
                require_tensor_record(record)


if __name__ == '__main__':
    unittest.main()

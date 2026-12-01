"""Check fixed reservoir geometry and the original run convention."""

import unittest
import subprocess
import sys
from pathlib import Path
import tempfile

from sic_transport import reservoir_bounds


class ReservoirGeometryTest(unittest.TestCase):
    def test_damping_cli_rejects_invalid_times_before_creating_output(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'invalid'
            for value in ['0', '-1', 'nan', 'inf']:
                result = subprocess.run([sys.executable, str(Path(__file__).with_name('sic_transport.py')),
                                         '--potential', 'unused', '--output', str(output),
                                         '--reservoir-damping-ps', value], capture_output=True, text=True)
                self.assertEqual(result.returncode, 2)
                self.assertIn('finite positive reservoir damping time', result.stderr)
                self.assertFalse(output.exists())

    def test_timestep_cli_rejects_invalid_values_before_output(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'invalid'
            for value in ['0', '-1', 'nan', 'inf']:
                result = subprocess.run([sys.executable, str(Path(__file__).with_name('sic_transport.py')),
                                         '--potential', 'unused', '--output', str(output),
                                         '--timestep-fs', value], capture_output=True, text=True)
                self.assertEqual(result.returncode, 2)
                self.assertIn('finite positive integration time step', result.stderr)
                self.assertFalse(output.exists())

    def test_fixed_width_does_not_scale_with_box_length(self):
        for zlo in [-2.5, 0, 3.2]:
            for length in [60, 120, 240]:
                hot_end, cold_start, cold_end = reservoir_bounds(zlo, length, 4)
                self.assertAlmostEqual(hot_end - zlo, 4)
                self.assertAlmostEqual(cold_end - cold_start, 4)
                self.assertAlmostEqual(cold_start - zlo, length / 2)

    def test_legacy_default_preserves_completed_run_geometry(self):
        self.assertEqual(reservoir_bounds(-2, 120), (8, 58, 68))

    def test_width_stays_inside_the_declared_excluded_profile_bins(self):
        for width in [0, -1, 5.01, float('nan'), float('inf')]:
            with self.assertRaises(ValueError):
                reservoir_bounds(0, 60, width)
        self.assertEqual(reservoir_bounds(0, 60, 5), (5, 30, 35))


if __name__ == '__main__':
    unittest.main()

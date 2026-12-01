"""Check axis direction, temperature units, and interpolation boundaries."""

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from digitize_goela import axis_value, digitize, interpolate


class FigureReadingTest(unittest.TestCase):
    def test_unmatched_source_cannot_produce_a_reference(self):
        with tempfile.TemporaryDirectory() as directory:
            source, output = Path(directory) / 'wrong.pdf', Path(directory) / 'result.json'
            source.write_bytes(b'Unmatched source fixture')
            result = subprocess.run([sys.executable, str(Path(__file__).with_name('digitize_goela.py')),
                                     str(source), str(output)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)
            self.assertIn('does not match the retained source hash', result.stderr)
            self.assertFalse(output.exists())

    def test_inverted_image_axis_and_independent_linear_reference(self):
        self.assertEqual(axis_value(75, [100, 0], [0, 200]), 50)
        self.assertEqual(interpolate([[1000, 80], [1400, 40]], 1200), 60)
        with self.assertRaises(ValueError):
            interpolate([[1000, 80], [1400, 40]], 1500)

    def test_retained_source_uses_celsius_and_preserves_pixel_envelope(self):
        spec = json.loads(Path(__file__).with_name('goela-figure2-pixels.json').read_text())
        result = digitize(spec)
        self.assertAlmostEqual(result['temperature_C'], 1226.85)
        low, high = result['pixel_reading_envelope_W_per_mK']
        self.assertLess(low, result['interpolated_conductivity_W_per_mK'])
        self.assertGreater(high, result['interpolated_conductivity_W_per_mK'])
        self.assertIn('excludes experimental', result['uncertainty_scope'])


if __name__ == '__main__':
    unittest.main()

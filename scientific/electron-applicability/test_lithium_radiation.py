"""Exercise the native radiation path and its domain boundaries."""
from pathlib import Path
import subprocess
import tempfile
import unittest

import numpy as np
from scipy.constants import Boltzmann, h, c

from check_lithium_radiation import native


class NativeRadiation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.executable = Path(cls.directory.name)/'populations'
        source = Path(__file__).with_name('lithium_populations.rs')
        subprocess.run(['/Users/noahs/.cargo/bin/rustc', '--edition=2021', '-O', str(source), '-o', str(cls.executable)], check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_two_level_analytic_and_density_limits(self):
        levels = np.array([[2., 0.], [6., 10000.]])
        t, a = 10000., 1e8
        down = 8.629e-12/(6*np.sqrt(t))
        up = 8.629e-12/(2*np.sqrt(t))*np.exp(-h*c*100*10000/(Boltzmann*t))
        for density in (1e2, 1e18, 1e35):
            with self.subTest(density=density):
                p, _, _, _ = native(self.executable, levels, t, {(1, 0):1.}, {(1, 0):a}, density)
                expected = density*up/(density*(up+down)+a)
                self.assertLess(abs(p[1]/expected-1), 1e-10)
                if density == 1e2:
                    self.assertLess(abs(p[1]/(density*up/a)-1), 1e-10)
                if density == 1e35:
                    self.assertLess(abs(p[1]/(up/(up+down))-1), 1e-10)

    def test_zero_radiation_preserves_legacy_equilibrium(self):
        levels = np.array([[2., 0.], [6., 10000.]])
        p, _, _, _ = native(self.executable, levels, 10000., {(1, 0):1.}, {(1, 0):0.}, 1e18)
        legacy = subprocess.run([str(self.executable)], input='T 10000\nL 0 2 0\nL 1 6 10000\nC 1 0 1\n', text=True, capture_output=True, check=True)
        self.assertTrue(legacy.stdout.startswith('scale_m3_s,'))
        expected = np.array([float(line.split(',')[1]) for line in legacy.stdout.splitlines()[3:]])
        np.testing.assert_allclose(p, expected, rtol=0, atol=1e-14)

    def test_invalid_native_records(self):
        base = 'T 10000\nL 0 2 0\nL 1 6 10000\nC 1 0 1\n'
        cases = ['A 1 0 1\n', 'N 0\n', 'N -1\n', 'N NaN\n', 'N inf\n',
                 'N 1e-320\nA 1 0 1\n', 'N 1e18\nN 1e18\n',
                 'N 1e18\nA 0 1 1\n', 'N 1e18\nA 2 0 1\n',
                 'N 1e18\nA 1 0 -1\n', 'N 1e18\nA 1 0 NaN\n',
                 'N 1e18\nA 1 0 1\nA 1 0 1\n']
        for suffix in cases:
            with self.subTest(records=suffix):
                result = subprocess.run([str(self.executable)], input=base+suffix, text=True, capture_output=True)
                self.assertNotEqual(result.returncode, 0)


if __name__ == '__main__':
    unittest.main()

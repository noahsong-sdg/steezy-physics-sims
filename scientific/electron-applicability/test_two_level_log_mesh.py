"""Physical-volume and input-boundary checks for the logarithmic slab mode."""
from pathlib import Path
import subprocess
import tempfile
import unittest

import numpy as np
from check_two_level_mesh import native
from check_two_level_log_mesh import independent


class LogarithmicMesh(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory=tempfile.TemporaryDirectory()
        cls.raw=Path(cls.directory.name)
        cls.executable=cls.raw/'native'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(Path(__file__).with_name('two_level_transfer.rs')),'-o',str(cls.executable)],check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_weighted_ledger_and_independent_populations(self):
        d,p=native(self.executable,self.raw,1000,1,.001,8,32,128,'surface-log')
        expected,residual=independent(1000,1,.001)
        self.assertLess(float(max(abs(p[:,3]-expected))),1e-6)
        self.assertLess(residual,1e-9)
        widths=p[:,5]
        self.assertTrue(np.all(widths>0))
        np.testing.assert_array_equal(widths,widths[::-1])
        self.assertAlmostEqual(float(widths.sum()),1,places=12)
        self.assertAlmostEqual(float(widths@p[:,3]),d['mean_upper'],places=14)
        self.assertLess(d['energy_error'],1e-7)
        np.testing.assert_allclose(p[:,3],p[::-1,3],atol=1e-12,rtol=0)

    def test_logarithmic_grid_above_previous_limit(self):
        d,p=native(self.executable,self.raw,.01,1,.1,1026,4,8,'surface-log')
        self.assertEqual(p.shape,(1026,6))
        self.assertAlmostEqual(float(p[:,5].sum()),1,places=12)
        self.assertLess(d['residual'],1e-9)

    def test_logarithmic_domain(self):
        for payload in ('1 1 .1 7 32 64 surface-log','1 1 .1 2050 32 64 surface-log'):
            result=subprocess.run([str(self.executable)],input=payload,text=True,capture_output=True)
            self.assertNotEqual(result.returncode,0)


if __name__=='__main__':
    unittest.main()

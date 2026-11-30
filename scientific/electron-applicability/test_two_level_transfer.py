"""Coupled thermal, boundary, and cell-integral regression checks."""
from pathlib import Path
import subprocess
import tempfile
import unittest

import numpy as np

from check_two_level_transfer import native,independent_operator
from check_slab_escape import reference


class CoupledTransfer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory=tempfile.TemporaryDirectory()
        cls.executable=Path(cls.directory.name)/'coupled'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(Path(__file__).with_name('two_level_transfer.rs')),'-o',str(cls.executable)],check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_high_collision_thermal_limit(self):
        _,population=native(self.executable,1,1,1-1e-6,8)
        thermal=3*np.exp(-1)/(1+3*np.exp(-1))
        self.assertLess(max(abs(population[:,3]-thermal)),1e-6)

    def test_boundary_symmetry_and_energy(self):
        diagnostics,population=native(self.executable,1000,1,.001,16)
        np.testing.assert_allclose(population[:,3],population[::-1,3],rtol=0,atol=1e-12)
        self.assertLess(abs(diagnostics['left_flux']/diagnostics['right_flux']-1),1e-12)
        self.assertLess(diagnostics['energy_error'],1e-7)

    def test_cell_operator_matches_fixed_source_escape(self):
        matrix=independent_operator(np.full(8,1/8))
        mean=(matrix@np.ones(8)).mean()
        self.assertLess(abs(mean-(1-reference(1,'gaussian'))),1e-9)

    def test_cell_operator_reciprocity(self):
        depths=np.array([.1,.2,.3,.4])
        matrix=independent_operator(depths)
        weighted=depths[:,None]*matrix
        np.testing.assert_allclose(weighted,weighted.T,rtol=0,atol=1e-12)
        self.assertGreaterEqual(matrix.min(),-1e-12)
        self.assertLessEqual(max(matrix.sum(axis=1)),1+1e-12)

    def test_invalid_native_inputs(self):
        for payload in ['-1 1 .1 8 32 64','100001 1 .1 8 32 64','1 0 .1 8 32 64',
                        '1 NaN .1 8 32 64','1 1 0 8 32 64','1 1 1 8 32 64','1 1 .1 1 32 64',
                        '1 1 .1 257 32 64','1 1 .1 8 3 64','1 1 .1 8 129 64',
                        '1 1 .1 8 32 7','1 1 .1 8 32 257','1 1 .1']:
            with self.subTest(payload=payload):
                result=subprocess.run([str(self.executable)],input=payload,text=True,capture_output=True)
                self.assertNotEqual(result.returncode,0)


if __name__=='__main__':
    unittest.main()

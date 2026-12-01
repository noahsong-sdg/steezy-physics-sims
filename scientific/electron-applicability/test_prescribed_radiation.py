"""Native controls for photon occupation and old zero-occupation commands."""
from pathlib import Path
import subprocess
import tempfile
import unittest

import numpy as np
from check_prescribed_radiation import evaluate


class PrescribedRadiation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory=tempfile.TemporaryDirectory()
        cls.raw=Path(cls.directory.name)
        cls.executable=cls.raw/'native'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(Path(__file__).with_name('lithium_populations.rs')),'-o',str(cls.executable)],check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_finite_occupation_matches_directed_edges(self):
        _,d=evaluate(self.executable,self.raw,'occupied',np.array([[2.,0.],[6.,10000.]]),10000,1e18,{(1,0):1.},{(1,0):1e8},{(1,0):1.})
        self.assertLess(d['populationError'],1e-10)
        self.assertLess(d['energyError'],1e-10)
        self.assertLess(d['scaleError'],1e-12)

    def test_explicit_zero_is_byte_identical(self):
        payload='T 10000\nN 1e18\nL 0 2 0\nL 1 6 10000\nC 1 0 1\nA 1 0 1e8\n'
        old=subprocess.run([str(self.executable)],input=payload,text=True,capture_output=True,check=True).stdout
        zero=subprocess.run([str(self.executable)],input=payload+'J 1 0 0\n',text=True,capture_output=True,check=True).stdout
        self.assertEqual(old,zero)

    def test_invalid_occupation_records(self):
        base='T 10000\nN 1e18\nL 0 2 0\nL 1 6 10000\nC 1 0 1\n'
        for suffix in ('J 1 0 1\n','A 1 0 1\nJ 0 1 1\n','A 1 0 1\nJ 2 0 1\n',
                       'A 1 0 1\nJ 1 0 -1\n','A 1 0 1\nJ 1 0 NaN\n','A 1 0 1\nJ 1 0 inf\n',
                       'A 1 0 1\nJ 1 0 1\nJ 1 0 1\n','A 1 0 1e308\nJ 1 0 100\n'):
            with self.subTest(suffix=suffix):
                result=subprocess.run([str(self.executable)],input=base+suffix,text=True,capture_output=True)
                self.assertNotEqual(result.returncode,0)
        result=subprocess.run([str(self.executable)],input=base.replace('N 1e18\n','')+'J 1 0 1\n',text=True,capture_output=True)
        self.assertNotEqual(result.returncode,0)


if __name__=='__main__':
    unittest.main()

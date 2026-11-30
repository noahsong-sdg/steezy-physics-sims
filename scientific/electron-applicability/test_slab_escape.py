"""Native grazing-ray regression and fixed-source transport boundaries."""
from pathlib import Path
import subprocess
import tempfile
import unittest

from check_slab_escape import native, reference


class NativeSlabEscape(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory=tempfile.TemporaryDirectory()
        cls.executable=Path(cls.directory.name)/'escape'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(Path(__file__).with_name('slab_escape.rs')),'-o',str(cls.executable)],check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_grazing_ray_regression(self):
        for tau in (1e-6,1e-4):
            for profile in ('grey','gaussian'):
                with self.subTest(tau=tau,profile=profile):
                    fine,_=native(self.executable,tau,256,384,profile)
                    coarse,_=native(self.executable,tau,128,384,profile)
                    self.assertLessEqual(abs(fine-reference(tau,profile)),1e-6)
                    self.assertLessEqual(abs(fine-coarse),1e-6)

    def test_wing_escape_and_probability_ledger(self):
        grey,_=native(self.executable,10,256,384,'grey')
        gaussian,absorbed=native(self.executable,10,256,384,'gaussian')
        self.assertGreater(gaussian,grey)
        self.assertAlmostEqual(gaussian+absorbed,1,places=14)

    def test_invalid_native_inputs(self):
        for payload in ['-1 256 384 grey','NaN 256 384 grey','inf 256 384 grey',
                        '1000001 256 384 grey','1 0 384 grey','1 513 384 grey',
                        '1 256 0 gaussian','1 256 513 gaussian','1 256 384 other','1 256']:
            with self.subTest(payload=payload):
                result=subprocess.run([str(self.executable)],input=payload,text=True,capture_output=True)
                self.assertNotEqual(result.returncode,0)


if __name__=='__main__':
    unittest.main()

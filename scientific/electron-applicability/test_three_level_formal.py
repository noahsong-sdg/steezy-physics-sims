"""Controls for the fixed-population native transfer probe."""
from pathlib import Path
import subprocess
import tempfile
import unittest
import numpy as np
from check_three_level_formal import probe
from check_slab_escape import reference


class FormalProbe(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory=tempfile.TemporaryDirectory()
        cls.executable=Path(cls.directory.name)/'probe'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(Path(__file__).with_name('slab_formal_probe.rs')),'-o',str(cls.executable)],check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_uniform_gaussian_source_has_independent_escape(self):
        _,_,boundary,intensity=probe(self.executable,np.full(8,.125),np.ones(8),32,128)
        escape=reference(1,'gaussian')
        self.assertLess(abs(sum(boundary)-escape),1e-9)
        self.assertLess(abs(float(intensity.mean())-(1-escape)),1e-9)
        np.testing.assert_allclose(intensity,intensity[::-1],atol=1e-13,rtol=0)

    def test_thin_line_grazing_ray_resolution(self):
        from check_two_level_transfer import independent_operator
        values=np.loadtxt(Path(__file__).with_name('formal-angular-regression.in'),skiprows=1)
        depths,source=values.T
        expected=independent_operator(depths)@source
        _,_,_,coarse=probe(self.executable,depths,source,32,128)
        _,_,_,fine=probe(self.executable,depths,source,64,256)
        self.assertGreater(float(max(abs(coarse-expected))/max(source)),1e-6)
        self.assertLess(float(max(abs(fine-expected))/max(source)),1e-6)

    def test_invalid_domain_is_rejected(self):
        valid='32 128\n'+'0.125 1\n'*8
        for payload in ('',valid.replace('32 128','3 128'),valid.replace('32 128','256 128'),valid.replace('0.125','NaN',1),
                        valid.replace('0.125','-1',1),valid.replace('0.125 1','0.125 0',1),valid+'1 1'):
            with self.subTest(payload=payload):
                result=subprocess.run([str(self.executable)],input=payload,text=True,capture_output=True)
                self.assertNotEqual(result.returncode,0)


if __name__=='__main__':
    unittest.main()

"""Native absorption boundaries and Doppler scaling checks."""
from pathlib import Path
import subprocess
import tempfile
import unittest

from scipy.constants import atomic_mass

from check_lithium_opacity import native


class NativeOpacity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.executable = Path(cls.directory.name)/'opacity'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(Path(__file__).with_name('lithium_opacity.rs')),'-o',str(cls.executable)],check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_temperature_and_column_scaling(self):
        a=native(self.executable,3.69e7,2,4,14903.957,300,7*atomic_mass)
        b=native(self.executable,3.69e7,2,4,14903.957,1200,7*atomic_mass)
        self.assertAlmostEqual(b['sigma0_m2']/a['sigma0_m2'],0.5,places=12)
        self.assertAlmostEqual(b['column_tau1_m2_inverse']/a['column_tau1_m2_inverse'],2,places=12)
        self.assertAlmostEqual(a['sigma0_m2']*a['column_tau_point1_m2_inverse'],0.1,places=14)

    def test_invalid_and_unrepresentable_inputs(self):
        base=[3.69e7,2,4,14903.957,1000,7*atomic_mass]
        for index in range(6):
            for invalid in (0,-1,float('nan'),float('inf')):
                with self.subTest(index=index,invalid=invalid):
                    changed=base.copy()
                    changed[index]=invalid
                    result=subprocess.run([str(self.executable)],input=' '.join(map(str,changed)),text=True,capture_output=True)
                    self.assertNotEqual(result.returncode,0)
        result=subprocess.run([str(self.executable)],input='1 2 3',text=True,capture_output=True)
        self.assertNotEqual(result.returncode,0)
        changed=base.copy()
        changed[3]=1e-300
        result=subprocess.run([str(self.executable)],input=' '.join(map(str,changed)),text=True,capture_output=True)
        self.assertNotEqual(result.returncode,0)


if __name__ == '__main__':
    unittest.main()

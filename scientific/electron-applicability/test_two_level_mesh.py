"""Check mesh accounting and compatibility with retained uniform outputs."""
from pathlib import Path
import subprocess
import tempfile
import unittest

import numpy as np
from check_two_level_mesh import native


class SurfaceMesh(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory=tempfile.TemporaryDirectory()
        cls.raw=Path(cls.directory.name)
        cls.executable=cls.raw/'native'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(Path(__file__).with_name('two_level_transfer.rs')),'-o',str(cls.executable)],check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_physical_width_and_energy_accounting(self):
        d,p=native(self.executable,self.raw,1000,1,.001,32)
        widths=p[:,5]
        self.assertTrue(np.all(widths>0))
        np.testing.assert_array_equal(widths,widths[::-1])
        self.assertAlmostEqual(sum(widths),1,places=14)
        self.assertAlmostEqual(float(widths@p[:,3]),d['mean_upper'],places=14)
        self.assertGreater(abs(float(p[:,3].mean())-d['mean_upper']),.01)
        q=.001/.999/(-np.expm1(-1))
        collision=float(1000*q*(widths@(np.exp(-1)*(1-p[:,3])-p[:,3]/3)))
        self.assertAlmostEqual(collision,d['collision_flux'],places=12)
        self.assertLess(d['energy_error'],1e-7)
        np.testing.assert_allclose(p[:,4],1-4*p[:,3]/3,rtol=0,atol=1e-14)

    def test_old_command_matches_explicit_uniform(self):
        payload='1000 1 .001 16 32 64'
        old=subprocess.run([str(self.executable)],input=payload,text=True,capture_output=True,check=True).stdout
        explicit=subprocess.run([str(self.executable)],input=payload+' uniform',text=True,capture_output=True,check=True).stdout
        self.assertEqual(old,explicit)
        self.assertEqual(len(old.splitlines()[2].split(',')),5)

    def test_surface_mesh_above_old_limit(self):
        d,p=native(self.executable,self.raw,.01,1,.1,258,4,8)
        self.assertEqual(p.shape,(258,6))
        self.assertLess(d['residual'],1e-9)
        self.assertAlmostEqual(float(p[:,5].sum()),1,places=14)

    def test_invalid_mesh(self):
        for payload in ('1 1 .1 8 32 64 unknown','1 1 .1 7 32 64 surface4',
                        '1 1 .1 1026 32 64 surface4','1 1 .1 257 32 64 uniform'):
            result=subprocess.run([str(self.executable)],input=payload,text=True,capture_output=True)
            self.assertNotEqual(result.returncode,0)


if __name__=='__main__':
    unittest.main()

"""Native coupled-solve and command-domain controls."""
from pathlib import Path
import subprocess
import tempfile
import unittest
import numpy as np
from check_three_level_native import native


class NativeThreeLevel(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory=tempfile.TemporaryDirectory()
        cls.executable=Path(cls.directory.name)/'three-level'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(Path(__file__).with_name('three_level_transfer.rs')),'-o',str(cls.executable)],check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_low_depth_energy_and_symmetry(self):
        _,result,row,state=native(self.executable,.01,5.,.001)
        self.assertTrue(row['passed'],result.stderr)
        self.assertTrue(np.all(state[:,2:5]>0))
        np.testing.assert_allclose(state[:,2:5],state[::-1,2:5],rtol=0,atol=1e-13)
        np.testing.assert_allclose(state[:,2:5].sum(axis=1),1,atol=1e-15,rtol=0)
        _,result,warm,again=native(self.executable,.01,5.,.001,state[:,5:7].ravel())
        self.assertTrue(warm['passed'],result.stderr)
        np.testing.assert_allclose(again[:,2:5],state[:,2:5],atol=1e-13,rtol=0)

    def test_explicit_mesh_preserves_legacy_and_solves_sixteen_cells(self):
        _,legacy,row,_=native(self.executable,.01,1.,.001)
        self.assertTrue(row['passed'],legacy.stderr)
        _,explicit,row,_=native(self.executable,.01,1.,.001,cells=8)
        self.assertTrue(row['passed'],explicit.stderr)
        self.assertEqual(legacy.stdout,explicit.stdout)
        _,result,row,state=native(self.executable,.01,1.,.001,cells=16)
        self.assertTrue(row['passed'],result.stderr)
        self.assertEqual(state.shape,(16,7))

    def test_fine_mesh_command_and_balance(self):
        for cells in (64,128):
            _,result,row,state=native(self.executable,.01,5.,.001,cells=cells)
            self.assertTrue(row['passed'],result.stderr)
            self.assertEqual(state.shape,(cells,7))
            np.testing.assert_allclose(state[:,2:5],state[::-1,2:5],rtol=0,atol=1e-13)

    def test_invalid_inputs_fail_before_solve(self):
        valid='.01 1 .001 64 128'
        for payload in ('',valid+' 1',valid.replace('.01','NaN',1),valid.replace(' 1 ',' 0 '),
                        valid.replace('.001','-1'),valid.replace('64','32'),valid.replace('128','64'),
                        valid+' '+' '.join(['6']*16),valid+' 7',valid+' 1024',valid+' 16 1'):
            with self.subTest(payload=payload):
                result=subprocess.run([str(self.executable)],input=payload,text=True,capture_output=True)
                self.assertNotEqual(result.returncode,0)


if __name__=='__main__':
    unittest.main()

"""Extended preconditioned mesh command, physical balance, and domain checks."""
from pathlib import Path
import subprocess
import tempfile
import unittest
import numpy as np
from check_three_level_native import native


class ExtendedThreeLevel(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.executable = Path(cls.directory.name)/'three-level-extended'
        subprocess.run(['/Users/noahs/.cargo/bin/rustc', '--edition=2021', '-O',
            '--cfg', 'newton_gmres', '--cfg', 'block_preconditioner', str(Path(__file__).with_name('three_level_transfer.rs')),
            '-o', str(cls.executable)], check=True)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_larger_mesh_balance_reflection_and_warm_state(self):
        for cells in (1024, 2048):
            _, result, row, state = native(self.executable, .01, 5., .001, cells=cells)
            self.assertTrue(row['passed'], result.stderr)
            self.assertEqual(state.shape, (cells, 7))
            np.testing.assert_allclose(state[:, 2:5], state[::-1, 2:5], atol=1e-13, rtol=0)
            np.testing.assert_allclose(state[:, 2:5].sum(axis=1), 1., atol=1e-15, rtol=0)
            _, result, warm, again = native(self.executable, .01, 5., .001,
                state[:, 5:7].ravel(), cells=cells)
            self.assertTrue(warm['passed'], result.stderr)
            np.testing.assert_allclose(again[:, 2:5], state[:, 2:5], atol=1e-13, rtol=0)

    def test_undeclared_and_mismatched_mesh_vectors_are_rejected(self):
        for payload in ('.01 5 .001 64 128 4096', '.01 5 .001 64 128 1024 1',
                        '.01 5 .001 64 128 2048 '+' '.join(['1']*2048)):
            with self.subTest(header=payload[:30]):
                result = subprocess.run([str(self.executable)], input=payload,
                    text=True, capture_output=True)
                self.assertNotEqual(result.returncode, 0)


if __name__ == '__main__':
    unittest.main()

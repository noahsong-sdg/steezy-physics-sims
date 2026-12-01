"""Exact-node and stale-source controls for the direct rate comparison."""
from pathlib import Path
import tempfile
import unittest
from check_lithium_direct_rate import exact_node
from check_lithium_populations import load_source


class DirectRateControls(unittest.TestCase):
    def test_exact_nodes(self):
        self.assertEqual(exact_node([5000., 10000., 20000., 50000.], 20000.), 2)
        self.assertEqual(exact_node([5000., 10000., 20000., 50000.], 50000.), 3)

    def test_missing_or_duplicate_node(self):
        for grid, target in [([5000., 10000.], 8000.), ([20000., 20000.], 20000.)]:
            with self.assertRaises(ValueError): exact_node(grid, target)

    def test_stale_source(self):
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder)/'old-source.dat'
            source.write_text('stale source before acquisition\n')
            with self.assertRaisesRegex(ValueError, 'Source identity changed'):
                load_source(source)


if __name__ == '__main__':
    unittest.main()

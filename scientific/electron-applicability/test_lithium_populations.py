"""Synthetic failure controls for the closed population calculation."""
from pathlib import Path
import tempfile
import unittest

import numpy as np

from check_lithium_populations import load_source, reference


class PopulationControls(unittest.TestCase):
    def setUp(self):
        self.levels = np.array([[2., 0.], [6., 10000.], [10., 20000.]])
        self.strengths = {(1, 0): 1., (2, 0): 2., (2, 1): 3.}
        self.q, self.p, self.analytic, _ = reference(self.levels, 10000., self.strengths)

    def test_closed_equilibrium(self):
        np.testing.assert_allclose(self.p, self.analytic, atol=1e-14, rtol=0)
        np.testing.assert_allclose(self.q.sum(axis=0), 0, atol=1e-14)

    def test_changed_weight(self):
        changed = self.levels.copy()
        changed[1, 0] *= 2
        _, population, _, _ = reference(changed, 10000., self.strengths)
        self.assertGreater(max(abs(population-self.analytic)), 1e-3)

    def test_altered_energy_units(self):
        changed = self.levels.copy()
        changed[:, 1] *= 100
        _, population, _, _ = reference(changed, 10000., self.strengths)
        self.assertGreater(max(abs(population-self.analytic)), 1e-3)

    def test_transposed_source_states(self):
        changed = self.levels.copy()
        changed[[0, 1]] = changed[[1, 0]]
        _, population, _, _ = reference(changed, 10000., self.strengths)
        self.assertGreater(max(abs(population-self.analytic)), 1e-3)

    def test_transposed_generator(self):
        self.assertGreater(max(abs(self.q.T @ self.analytic)), 1e-3)

    def test_stale_source(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'stale.dat'
            path.write_text('stale pre-migration source\n')
            with self.assertRaisesRegex(ValueError, 'Source identity changed'):
                load_source(path)



if __name__ == '__main__':
    unittest.main()

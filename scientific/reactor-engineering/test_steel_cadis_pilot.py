import unittest
import openmc
from steel_cadis_pilot import isotropic_importance_sources, window_coverage
from types import SimpleNamespace
import numpy as np


class ImportanceSourceTests(unittest.TestCase):
    def test_directional_benchmark_source_is_not_mutated(self):
        original = openmc.IndependentSource(
            space=openmc.stats.Point((1, 2, 3)),
            angle=openmc.stats.Monodirectional((0, 1, 0)),
            energy=openmc.stats.Discrete([14e6], [1]), strength=.25)
        result = isotropic_importance_sources([original])[0]
        self.assertIsInstance(original.angle, openmc.stats.Monodirectional)
        self.assertIsInstance(result.angle, openmc.stats.Isotropic)
        self.assertEqual(result.strength, original.strength)
        self.assertEqual(result.space.xyz, original.space.xyz)
        self.assertEqual(list(result.energy.x), list(original.energy.x))
        self.assertIsNot(result.energy, original.energy)

    def test_linear_spectrum_is_integrated_at_group_boundaries(self):
        source = openmc.IndependentSource(energy=openmc.stats.Tabular([0, 2], [0, 1]))
        result = isotropic_importance_sources([source], [0, 1, 2])[0]
        self.assertEqual(list(result.energy.p), [.25, .75])
        self.assertIsInstance(source.energy, openmc.stats.Tabular)

    def test_disabled_or_nonfinite_windows_are_not_usable(self):
        self.assertFalse(window_coverage([SimpleNamespace(lower_ww_bounds=np.array([-1., 0., np.nan]))])['usable'])
        self.assertFalse(window_coverage([])['usable'])
        self.assertTrue(window_coverage([SimpleNamespace(lower_ww_bounds=np.array([.1]))])['usable'])


if __name__ == '__main__':
    unittest.main()

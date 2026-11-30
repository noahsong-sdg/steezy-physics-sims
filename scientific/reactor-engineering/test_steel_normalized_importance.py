import tempfile
import unittest
from pathlib import Path
import numpy as np
import openmc
from steel_forward_response import normalized_sources
from steel_normalized_importance import detector_sources


class NormalizedImportanceTests(unittest.TestCase):
    def setUp(self):
        self.cells = [openmc.Cell(), openmc.Cell()]

    def test_unequal_detector_weights_survive_xml(self):
        flux = np.array([[1., 2.], [10., 20.]])
        coefficients, _ = normalized_sources(flux, [[2., 2.], [0., 3.]])
        sources, scale = detector_sources(self.cells, [0., 1., 2.], coefficients)
        settings = openmc.Settings()
        settings.random_ray = {'adjoint': True, 'adjoint_source': sources}
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'settings.xml'
            settings.export_to_xml(path)
            saved = openmc.Settings.from_xml(path).random_ray['adjoint_source']
        restored = np.array([source.strength*np.asarray(source.energy.p) for source in saved])
        np.testing.assert_allclose(restored*scale, coefficients, rtol=1e-14)
        np.testing.assert_allclose((restored*scale*flux).sum(axis=1), [2., 2.])
        self.assertAlmostEqual(saved[0].strength, 10*saved[1].strength)
        self.assertEqual([s.constraints['domain_ids'] for s in saved], [[c.id] for c in self.cells])

    def test_common_coefficient_scale_cancels(self):
        first, _ = detector_sources(self.cells, [0, 1, 2], [[1, 0], [2, 3]])
        second, _ = detector_sources(self.cells, [0, 1, 2], [[10, 0], [20, 30]])
        for a, b in zip(first, second):
            self.assertEqual(a.strength, b.strength)
            np.testing.assert_allclose(a.energy.p, b.energy.p)

    def test_invalid_and_stale_group_shapes(self):
        for edges, coefficients in [([0, 1, 2], [[1], [1]]),
                                    ([0, 1], [[0], [1]]),
                                    ([0, 1], [[-1], [1]]),
                                    ([0, 1], [[np.nan], [1]]),
                                    ([0, 0], [[1], [1]])]:
            with self.subTest(edges=edges, coefficients=coefficients), self.assertRaises(ValueError):
                detector_sources(self.cells, edges, coefficients)
        with self.assertRaises(ValueError):
            detector_sources([self.cells[0]]*2, [0, 1], [[1], [1]])


if __name__ == '__main__':
    unittest.main()

import unittest
from pathlib import Path
import tempfile
import numpy as np
import openmc.data
from audit_production_data import gauss_average, relative, material


class ProductionDataTests(unittest.TestCase):
    def test_linear_and_quadratic_integrals_with_thresholds(self):
        f = openmc.data.Tabulated1D([1., 2., 3.], [1., 2., 3.])
        np.testing.assert_allclose(gauss_average([f], [0., 1., 3., 4.]), [0., 2., 0.], atol=1e-14)
        np.testing.assert_allclose(gauss_average([f, f], [0., 1., 3., 4.]), [0., 13/3, 0.], atol=1e-14)

    def test_unreviewed_interpolation_and_invalid_edges_fail(self):
        f = openmc.data.Tabulated1D([1., 2.], [1., 2.], [2], [5])
        with self.assertRaises(ValueError):
            gauss_average([f], [1., 2.])
        f = openmc.data.Tabulated1D([1., 2.], [1., 2.])
        with self.assertRaises(ValueError):
            gauss_average([f], [2., 1.])
        with self.assertRaises(ValueError):
            relative([1], [0])

    def test_material_identity_keeps_fractions_and_ignores_ids(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'materials.xml'
            def write(identifier, fraction):
                path.write_text(f'<materials><material id="{identifier}" name="steel" temperature="293.15">'
                    f'<density units="g/cm3" value="8"/><nuclide name="Fe56" wo="{fraction}"/>'
                    '</material></materials>')
                return material(path, 'steel')
            initial = write(1, .9)
            self.assertEqual(initial, write(2, .9))
            self.assertNotEqual(initial, write(2, .8))


if __name__ == '__main__':
    unittest.main()

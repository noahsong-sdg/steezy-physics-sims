"""Check the energy-curvature calculation with an independent SI parabola."""

import unittest

import numpy as np

from check_sic_static import energy_bulk_modulus


class StaticAnalysisTest(unittest.TestCase):
    def test_bulk_modulus_from_energy_curvature(self):
        equilibrium_volume_A3 = 1000
        volume_A3 = equilibrium_volume_A3 * (1 + np.linspace(-.002, .002, 9))
        volume_m3 = volume_A3 * 1e-30
        equilibrium_volume_m3 = equilibrium_volume_A3 * 1e-30
        modulus_Pa = 224e9
        energy_J = modulus_Pa / (2 * equilibrium_volume_m3) * (volume_m3 - equilibrium_volume_m3) ** 2
        energy_eV = energy_J / 1.602176634e-19 - 1000
        self.assertAlmostEqual(energy_bulk_modulus(volume_A3, energy_eV, equilibrium_volume_A3),
                               modulus_Pa / 1e9, places=6)


if __name__ == '__main__':
    unittest.main()

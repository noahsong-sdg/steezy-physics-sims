from copy import deepcopy
import unittest
from target_scales import scales


class TargetScaleTests(unittest.TestCase):
    def test_radius_changes_diffusion_time_by_area_not_radius(self):
        source = dict(source=dict(beamAreaM2=1., materialColumnM2=1e21), config=dict(
            backingConductivityWMK=400., backingHeatCapacityJm3K=3.45e6,
            backingThicknessM=.001, filmThicknessM=1e-6, filmHeatCapacityJm3K=2e6))
        first = scales(source)
        source['source']['beamAreaM2'] *= 4
        second = scales(source)
        self.assertAlmostEqual(second['radialTimeS']/first['radialTimeS'], 4.)
        self.assertAlmostEqual(second['radialFourierAt10S']/first['radialFourierAt10S'], .25)
        self.assertAlmostEqual(first['contactToBackingResistanceRatio'], 40.)
        self.assertAlmostEqual(first['classicalVolumetricCapacityJm3K'], 82838.94)

    def test_column_and_thickness_must_enter_density_together(self):
        source = dict(source=dict(beamAreaM2=1., materialColumnM2=1e21), config=dict(
            backingConductivityWMK=15., backingHeatCapacityJm3K=4e6,
            backingThicknessM=.001, filmThicknessM=1e-6, filmHeatCapacityJm3K=2e6))
        first = scales(source)
        changed = deepcopy(source)
        changed['config']['filmThicknessM'] *= 2
        second = scales(changed)
        self.assertEqual(second['formulaDensityPerM3'], first['formulaDensityPerM3']/2)
        self.assertAlmostEqual(second['impliedSpecificCapacityJKgK']/first['impliedSpecificCapacityJKgK'], 2.)


if __name__ == '__main__':
    unittest.main()

from copy import deepcopy
import math
import unittest
from beam_delivery import delivered_input


class BeamDeliveryTests(unittest.TestCase):
    def setUp(self):
        self.frozen=dict(beam=dict(beamEnergyKeV=100,beamCurrentA=.01,beamAreaM2=.01),target={})
        self.case=dict(beamProfile=dict(kind='top-hat',radiusM=.056),beamline=dict(lengthM=.3,radiusM=.02,apertureM=.06,gasK=300,
            emittanceMrad=0,gasPressurePa=0,chargeExchangeM2=0,magneticT=0,slopeRad=0,neutralization=1))

    def test_free_drift_sets_actual_area_without_mutating_input(self):
        before=deepcopy(self.frozen);result=delivered_input(self.frozen,self.case)
        self.assertEqual(self.frozen,before)
        self.assertAlmostEqual(result['beam']['beamAreaM2'],math.pi*.02**2)
        self.assertAlmostEqual(result['engineeringCase']['beamProfile']['radiusM'],.02)
        self.assertEqual(self.case['beamProfile']['radiusM'],.056)
        self.assertEqual(result['beam']['beamCurrentA'],.01)
        self.assertAlmostEqual(result['delivery']['powerResidualW'],0)

    def test_charge_exchange_is_retained_as_unresolved_power(self):
        self.case['beamline'].update(gasPressurePa=.01,chargeExchangeM2=1e-19)
        result=delivered_input(self.frozen,self.case)
        self.assertLess(result['beam']['beamCurrentA'],.01)
        self.assertGreater(result['delivery']['unresolvedNeutralPowerW'],0)
        self.assertAlmostEqual(result['delivery']['powerResidualW'],0,places=10)

    def test_aperture_and_frozen_radiation_are_domain_boundaries(self):
        self.frozen['target']['radiationBacking']='copper'
        with self.assertRaisesRegex(ValueError,'frozen nuclear'):delivered_input(self.frozen,self.case)
        self.frozen['target'].clear();self.case['beamline']['apertureM']=.01
        with self.assertRaisesRegex(ValueError,'aperture'):delivered_input(self.frozen,self.case)


if __name__=='__main__':unittest.main()

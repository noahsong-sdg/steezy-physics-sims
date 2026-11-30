import copy
import unittest
import numpy as np
from thermal import solve
from test_engineering import case,run


class RustThermalTests(unittest.TestCase):
    def compare(self,source,settings):
        before=copy.deepcopy((source,settings))
        native=solve(source,settings);reference=solve(source,settings,backend='python-reference')
        self.assertEqual((source,settings),before)
        self.assertEqual(len(native['history']),len(reference['history']))
        for a,b in zip(native['history'],reference['history']):
            self.assertEqual(a['timeS'],b['timeS'])
            for key in ['temperatureK','coolantK','maximumK']:
                np.testing.assert_allclose(a[key],b[key],rtol=1e-11,atol=1e-8)
            for key in ['storedChangeJ','depositedJ','outletHeatJ','pumpElectricJ','energyResidualJ']:
                np.testing.assert_allclose(a[key],b[key],rtol=1e-10,atol=1e-7)
        for key in ['interceptedFraction','outsideTargetFraction','singlePhaseLimitExceeded','qualified','scope']:
            self.assertEqual(native[key],reference[key])
        self.assertEqual(native['numericalBackend']['backend'],'rust-thermal-FV-v1')
        return native

    def test_both_backings_profiles_and_cooling_modes(self):
        for k,cv in [(400,3450000),(15,4000000)]:
            for profile in [dict(kind='top-hat',radiusM=.01),dict(kind='top-hat',radiusM=.04),dict(kind='gaussian',sigmaM=.008)]:
                for trip in [None,0,.253,.5,1.5]:
                    with self.subTest(k=k,profile=profile,trip=trip):
                        source=run();settings=case();settings.update(beamProfile=profile,coolantCells=1,radialCells=7)
                        if trip is not None:settings['lossOfCoolingS']=trip
                        source['config'].update(backingConductivityWMK=k,backingHeatCapacityJm3K=cv,contactResistanceM2KPerW=1e-4,initialK=310)
                        self.compare(source,settings)

    def test_next_radial_refinement_matches_reference_and_conserves_energy(self):
        source=run();settings=case();settings.update(radialCells=256,lossOfCoolingS=0)
        result=self.compare(source,settings)
        self.assertEqual(len(result['history'][-1]['temperatureK']),256)
        self.assertAlmostEqual(result['history'][-1]['storedChangeJ'],100,places=7)
        self.assertLess(abs(result['history'][-1]['energyResidualJ']),1e-7)
        for backend in ['rust','python-reference']:
            settings['radialCells']=257
            with self.assertRaisesRegex(ValueError,'2–256 radial cells'):
                solve(source,settings,backend=backend)

    def test_laminar_limit_crossing_and_zero_power(self):
        settings=case();settings['coolant'].update(massFlowKgS=.0001,maximumK=293.150001)
        self.assertTrue(self.compare(run(),settings)['singlePhaseLimitExceeded'])
        result=self.compare(run(0),settings)
        self.assertEqual(result['history'][-1]['energyResidualJ'],0)

    def test_independent_adiabatic_energy(self):
        source=run();settings=case();settings['lossOfCoolingS']=0
        result=solve(source,settings)
        final=result['history'][-1]
        self.assertAlmostEqual(final['storedChangeJ'],100,places=7)
        self.assertEqual(final['outletHeatJ'],0)
        self.assertLess(abs(final['energyResidualJ']),1e-7)

    def test_stale_input_and_domain_boundaries(self):
        for backend in ['rust','python-reference']:
            source=run();del source['history'][0]['cellDepositedPowerW']
            with self.assertRaises(KeyError):solve(source,case(),backend=backend)
            for value in [-1,float('nan'),float('inf')]:
                source=run();source['config']['contactResistanceM2KPerW']=value
                with self.assertRaisesRegex(ValueError,'contact resistance'):solve(source,case(),backend=backend)
        with self.assertRaises(ValueError):solve(run(),case(),backend='unknown')

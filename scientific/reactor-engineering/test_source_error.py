import copy
import unittest
from test_engineering import run,case
from source_error import temperature_bound
from thermal import solve


class SourceErrorTests(unittest.TestCase):
    def test_bound_contains_actual_temperature_change(self):
        for trip in [None,0,.253]:
            for conductivity in [15,400]:
                settings=case();settings['coolantCells']=1
                if trip is not None:settings['lossOfCoolingS']=trip
                source=run();source['config']['backingConductivityWMK']=conductivity
                changed=copy.deepcopy(source)
                changed['history'][0]['cellDepositedPowerW']=[26,24,25,25]
                bound=temperature_bound(source,changed,settings)['maximumTemperatureDifferenceBoundK']
                a=solve(source,settings);b=solve(changed,settings)
                error=max(abs(x-y) for ah,bh in zip(a['history'],b['history'])
                          for ar,br in zip(ah['temperatureK'],bh['temperatureK']) for x,y in zip(ar,br))
                self.assertGreater(bound,0);self.assertLessEqual(error,bound+1e-10)

    def test_zero_and_incompatible_inputs(self):
        source=run();self.assertEqual(temperature_bound(source,source,case())['maximumTemperatureDifferenceBoundK'],0)
        for change in ['time','material','beam','depth']:
            altered=copy.deepcopy(source)
            if change=='time':altered['history'][1]['timeS']+=.1
            if change=='material':altered['config']['filmConductivityWMK']*=2
            if change=='beam':altered['source']['beamCurrentA']=1
            if change=='depth':altered['history'][0]['cellDepositedPowerW'].pop()
            with self.assertRaises(ValueError):temperature_bound(source,altered,case())

    def test_nonfinite_capacity_and_negative_power_are_rejected(self):
        for change in ['capacity','power','cell-volume','initial-time']:
            source=run()
            if change=='capacity':source['config']['filmHeatCapacityJm3K']=float('inf')
            elif change=='power':source['history'][0]['cellDepositedPowerW'][0]=-1
            elif change=='initial-time':source['history'][0]['timeS']=-1
            else:
                source['config'].update(backingCells=1,backingThicknessM=float('inf'))
                for row in source['history']:row['cellDepositedPowerW']=row['cellDepositedPowerW'][:3]
            with self.assertRaises(ValueError):temperature_bound(source,source,case())

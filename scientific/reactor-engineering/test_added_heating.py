import unittest
import numpy as np
from thermal import solve
from test_engineering import case, run


class AddedHeatingTests(unittest.TestCase):
    def test_added_heat_reaches_both_backends_and_the_energy_ledger(self):
        source, settings = run(0), case()
        settings['lossOfCoolingS'] = 0
        base = solve(source, settings)
        nz = len(base['depthEdgesM'])-1
        extra = np.zeros((len(source['history']), settings['radialCells'], nz))
        extra[:, 0, 0] = 3.
        actual = solve(source, settings, additional_power=extra)
        reference = solve(source, settings, backend='python-reference', additional_power=extra)
        elapsed = source['history'][-1]['timeS']
        for a, b in zip(actual['history'], reference['history']):
            np.testing.assert_allclose(a['temperatureK'], b['temperatureK'], rtol=1e-11, atol=1e-8)
            self.assertLess(abs(a['energyResidualJ']), 1e-7)
        self.assertAlmostEqual(actual['history'][-1]['depositedJ'], 3*elapsed, places=9)
        self.assertAlmostEqual(actual['history'][-1]['storedChangeJ'], 3*elapsed, places=7)
        reduced = solve(source, settings, additional_power=extra, retain_fields=False)
        for full, small in zip(actual['history'], reduced['history']):
            self.assertEqual({k:v for k,v in full.items() if k!='temperatureK'}, small)
        zero = solve(source, settings, additional_power=np.zeros_like(extra))
        for a, b in zip(base['history'], zero['history']):
            self.assertEqual(a, b)

    def test_linear_superposition_keeps_the_combined_temperature_field(self):
        settings = case()
        charged = solve(run(), settings)
        nz = len(charged['depthEdgesM'])-1
        extra = np.zeros((len(run()['history']), settings['radialCells'], nz))
        extra[:, 0, 0] = 3.
        combined = solve(run(), settings, additional_power=extra)
        increment = solve(run(0), settings, additional_power=extra)
        inlet = settings['coolant']['inletK']
        for a, b, delta in zip(charged['history'], combined['history'], increment['history']):
            np.testing.assert_allclose(np.asarray(b['temperatureK']),
                np.asarray(a['temperatureK'])+np.asarray(delta['temperatureK'])-inlet,rtol=1e-11,atol=1e-8)
            self.assertGreaterEqual(delta['maximumK'],inlet)
            self.assertLessEqual(b['maximumK'],a['maximumK']+delta['maximumK']-inlet+1e-8)

    def test_stale_shape_nonfinite_and_negative_fields_are_rejected(self):
        for extra in [[], [[[1.]]], np.full((3, 4, 4), np.nan), np.full((3, 4, 4), -1.)]:
            with self.assertRaisesRegex(ValueError, 'Additional power'):
                solve(run(), case(), additional_power=extra)


if __name__ == '__main__':
    unittest.main()

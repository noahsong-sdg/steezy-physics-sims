"""Check transport analysis against an independently specified SI reference."""

import unittest
import json
from pathlib import Path
import tempfile
import hashlib

import numpy as np

from analyze_transport import estimate,analyze
from export_transport import export


class TransportAnalysisTest(unittest.TestCase):
    def test_periodic_power_and_si_units(self):
        energy = np.zeros((401, 9))
        energy[:, 0] = np.arange(401) * 1000
        times_ps = energy[:, 0] * .075 / 1000
        energy[:, 4] = -times_ps
        energy[:, 5] = times_ps
        energy[:, 6] = 1620
        energy[:, 7] = 1380
        profile = np.zeros((24, 7))
        fraction = (np.arange(24) + .5) / 24
        profile[:, 0] = np.arange(24) + 1
        profile[:, 1] = fraction
        profile[:, 2] = 36
        profile[:, 3] = 1500 - 100 * np.minimum(fraction, 1 - fraction)
        result = estimate(energy, np.array([profile] * 40), [10, 10, 100], .075)
        # One eV/ps passes through two areas of 100 square angstrom each.
        power_watts = 1.602176634e-19 / 1e-12
        area_m2 = (10e-10) ** 2
        gradient_K_per_m = 1 / 1e-10
        expected = power_watts / (2 * area_m2 * gradient_K_per_m)
        self.assertAlmostEqual(result['conductivity_W_per_mK'], expected, places=9)
        expected_conductance = power_watts / (2 * area_m2 * 240)
        self.assertAlmostEqual(result['reservoir_conductance_W_per_m2K'] / expected_conductance, 1, places=12)
        self.assertEqual(result['measured_reservoir_difference_K'], 240)
        self.assertAlmostEqual(result['power_imbalance_fraction'], 0, places=12)
        for branch in result['branches']:
            self.assertAlmostEqual(branch['r_squared'], 1, places=12)
        self.assertLess(result['branches'][0]['slope_K_per_A'], 0)
        self.assertGreater(result['branches'][1]['slope_K_per_A'], 0)
        with tempfile.TemporaryDirectory() as directory:
            folder=Path(directory)
            np.savetxt(folder/'energy.dat',energy)
            metadata={'box_lengths_A':[10,10,100],'timestep_fs':.075,'atoms':864,
                      'transverse':3,'length':12,'measurement':400000,
                      'fixed_volume_mean_temperature_K':1500,'fixed_volume_mean_pressure_bar':0,
                      'seed':829173,'half_difference':100,'equilibration':160000,
                      'relaxation':80000,'drive':200000,'potential_sha256':'a'*64,
                      'lammps_version':20250722,'reservoir_membership':'synthetic fixture'}
            (folder/'metadata.json').write_text(json.dumps(metadata))
            with (folder/'temperature.profile').open('w') as stream:
                stream.write('# Synthetic reference profile\n')
                for step in range(10000,400001,10000):
                    stream.write(f'{step} 24 864\n')
                    np.savetxt(stream,profile)
            report=analyze(folder)
            json.dumps(report,allow_nan=False)
            self.assertTrue(all(report['checks'].values()))
            self.assertAlmostEqual(report['result']['conductivity_W_per_mK'],expected,places=9)
            self.assertEqual(len(report['half_estimates']), 2)
            for half in report['half_estimates']:
                self.assertAlmostEqual(half['hot_reservoir_slope_eV_per_ps'], -1, places=12)
                self.assertAlmostEqual(half['cold_reservoir_slope_eV_per_ps'], 1, places=12)
                self.assertAlmostEqual(half['branches'][0]['slope_K_per_A'], -1, places=12)
                self.assertAlmostEqual(half['branches'][1]['slope_K_per_A'], 1, places=12)
                self.assertEqual(half['measured_reservoir_difference_K'], 240)
                self.assertAlmostEqual(half['conductivity_W_per_mK'], expected, places=9)
                np.testing.assert_allclose(half['mean_profile'], profile)
            np.testing.assert_allclose(report['block_reservoir_conductances_W_per_m2K'], expected_conductance)
            self.assertLess(report['block_reservoir_conductance_standard_error_W_per_m2K'], 1e-6)
            for name in ['input.lmp','config.json','prepared.data',
                         'measurement-initial.data','final.data']:
                (folder/name).write_text('Synthetic export fixture.\n')
            bath_commands='velocity all create 1500 829173 mom yes rot no dist gaussian\nfix hot_bath hot langevin 1600 1600 0.1 829174 tally yes zero yes\nfix cold_bath cold langevin 1400 1400 0.1 829175 tally yes zero yes\n'
            (folder/'input.lmp').write_text(bath_commands)
            exported=export(folder)
            self.assertEqual(exported['parameters']['reservoir_damping_ps'], .1)
            self.assertEqual(exported['parameters']['random_seeds'], {'velocity': 829173, 'hot': 829174, 'cold': 829175})
            (folder/'input.lmp').write_text(bath_commands.replace('829174', '929174').replace('829175', '929175'))
            self.assertEqual(export(folder)['parameters']['random_seeds'], {'velocity': 829173, 'hot': 929174, 'cold': 929175})
            (folder/'input.lmp').write_text(bath_commands.replace('velocity all create 1500 829173', 'velocity all create 1500 123'))
            with self.assertRaisesRegex(ValueError,'random seeds'):
                export(folder)
            for invalid_seeds in [bath_commands.split('\n', 1)[1], bath_commands.replace('829174', '0')]:
                (folder/'input.lmp').write_text(invalid_seeds)
                with self.assertRaisesRegex(ValueError,'random seeds'):
                    export(folder)
            (folder/'input.lmp').write_text(bath_commands)
            metadata['reservoir_damping_ps']=.2
            (folder/'metadata.json').write_text(json.dumps(metadata))
            with self.assertRaisesRegex(ValueError,'executed bath commands'):
                export(folder)
            (folder/'input.lmp').write_text(bath_commands.replace('0.1', '0.2'))
            self.assertEqual(export(folder)['parameters']['reservoir_damping_ps'], .2)
            metadata.pop('reservoir_damping_ps')
            (folder/'metadata.json').write_text(json.dumps(metadata))
            (folder/'input.lmp').write_text(bath_commands.replace('1400 1400 0.1', '1400 1400 0.2'))
            with self.assertRaisesRegex(ValueError,'executed bath commands'):
                export(folder)
            for invalid_commands in [bath_commands.replace('fix cold_bath cold', 'fix hot_bath hot'),
                                     bath_commands.replace('0.1', 'nan'), bath_commands.replace('0.1', '0')]:
                (folder/'input.lmp').write_text(invalid_commands)
                with self.assertRaisesRegex(ValueError,'executed bath commands'):
                    export(folder)
            (folder/'input.lmp').write_text(bath_commands)
            self.assertAlmostEqual(exported['parameters']['reservoir_width_A'],100/12)
            self.assertEqual(exported['parameters']['reservoir_width_basis'],'legacy two-of-24-bin convention')
            metadata['reservoir_width_A']=4
            (folder/'metadata.json').write_text(json.dumps(metadata))
            self.assertEqual(export(folder)['parameters']['reservoir_width_A'],4)
            metadata['reservoir_width_A']=10
            (folder/'metadata.json').write_text(json.dumps(metadata))
            with self.assertRaisesRegex(ValueError,'profile-fit geometry'):
                export(folder)
            metadata['reservoir_width_A']=4
            (folder/'metadata.json').write_text(json.dumps(metadata))
            self.assertEqual(len(exported['profiles']),40)
            self.assertAlmostEqual(exported['profiles'][-1]['endTimePs'],30,places=12)
            np.testing.assert_allclose(exported['energy'][-1],[30,30,30,0])
            self.assertEqual(exported['sourceSha256']['energy.dat'],
                             hashlib.sha256((folder/'energy.dat').read_bytes()).hexdigest())
            metadata['fixed_volume_mean_pressure_bar']=5000
            (folder/'metadata.json').write_text(json.dumps(metadata))
            self.assertFalse(export(folder)['analysis']['checks']['prepared_pressure'])
            # A failed physical screen can be shown. A truncated record cannot.
            np.savetxt(folder/'energy.dat',energy[:-1])
            with self.assertRaisesRegex(ValueError,'complete records'):
                export(folder)

    def test_zero_gradient_has_no_conductivity_estimate(self):
        energy = np.zeros((2, 9))
        energy[1, 0] = 1000
        energy[:, 4] = [0, -1]
        energy[:, 5] = [0, 1]
        profile = np.zeros((24, 7))
        profile[:, 1] = (np.arange(24) + .5) / 24
        profile[:, 3] = 1500
        result = estimate(energy, np.array([profile]), [10, 10, 100], .075)
        self.assertIsNone(result['conductivity_W_per_mK'])
        self.assertIsNone(result['reservoir_conductance_W_per_m2K'])
        energy[:, 6] = 1400
        energy[:, 7] = 1600
        reversed_baths = estimate(energy, np.array([profile]), [10, 10, 100], .075)
        self.assertIsNone(reversed_baths['reservoir_conductance_W_per_m2K'])


if __name__ == '__main__':
    unittest.main()

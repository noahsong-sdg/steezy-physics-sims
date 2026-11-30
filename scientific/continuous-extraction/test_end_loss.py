import csv
import tempfile
import unittest
from pathlib import Path
from audit_end_loss import HEADER, OUT, load, moments


class EndLossTests(unittest.TestCase):
    def test_flux_moment_distinguishes_volume_and_wall_energy(self):
        cs,drop,flux,removed=moments(5.,7.,1e-12)
        self.assertAlmostEqual(flux/cs,1.,places=11)
        self.assertAlmostEqual(removed,10.+drop,places=10)
        self.assertGreater(removed,1.5*5.)

    def test_reference_lifetime_does_not_pass_after_wall_energy(self):
        rows=load(OUT/'end-loss.csv')
        for te in (1.,5.,20.):
            for mass in (6.,7.):
                r=rows[64.,te,mass,.01,1e-4]
                self.assertGreater(r['required_lifetime_s'],1.)
                self.assertGreater(r['one_second_charge_electron_w'],r['ohmic_w'])

    def test_stale_missing_duplicate_and_nonfinite_rows(self):
        with (OUT/'end-loss.csv').open() as stream:
            lines=list(csv.reader(stream))
        nan=[r.copy() for r in lines]
        nan[1][HEADER.index('total_wall_w')]='nan'
        stale=[r.copy() for r in lines]
        stale[0][HEADER.index('electron_removed_w')]='electron_volume_energy_w'
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'rows.csv'
            for variant in (lines[:-1],lines+[lines[1]],nan,stale,lines+[['1']]):
                with path.open('w') as stream:
                    csv.writer(stream).writerows(variant)
                with self.assertRaises(ValueError):
                    load(path)


if __name__=='__main__':
    unittest.main()

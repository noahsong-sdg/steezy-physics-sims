"""Reject incomplete native control matrices and preserve reference identities."""
import tempfile
from pathlib import Path
import unittest
from audit_electron_scattering import check_matrix,measurements,effective_cut


class ScatteringAuditTest(unittest.TestCase):
    def test_effective_cuts_must_match_the_requested_run(self):
        log=' Material : backing\n Range cuts : gamma 10 nm e- 10 nm\n Energy thresholds : gamma 100 eV e- 134.358 eV\n'
        self.assertEqual(effective_cut(log,.01),134.358)
        with self.assertRaisesRegex(ValueError,'effective production cuts'):effective_cut(log,.1)
        with self.assertRaisesRegex(ValueError,'effective production cuts'):effective_cut('',.01)

    def test_old_and_duplicate_case_sets_are_rejected(self):
        with self.assertRaisesRegex(ValueError,'Incomplete or duplicate'):check_matrix([])
        row=dict(mode='target',backing='copper',physics='option4',seed=707,cutUM=.1,stepUM=1.,events=20000)
        with self.assertRaisesRegex(ValueError,'Incomplete or duplicate'):check_matrix([row]*32)

    def test_reference_numbers_continue_only_until_the_next_explicit_reference(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'Cu.csv'
            path.write_text('Copper,Z=29,\nE(keV),eta(%),Reference\n5,30,2\n10,31,\n'+''.join(f'10,{32+i},{3+i}\n' for i in range(8)))
            rows=measurements(path)
            self.assertEqual(rows[0]['reference'],'2');self.assertEqual(rows[1]['reference'],'3')
            self.assertEqual(rows[0]['backscatterCountPerPrimary'],.31)
            path.write_text('10,31,2\n')
            with self.assertRaisesRegex(ValueError,'Changed benchmark selection'):measurements(path)


if __name__=='__main__':unittest.main()

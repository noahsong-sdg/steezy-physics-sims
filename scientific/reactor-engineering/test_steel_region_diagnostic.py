import unittest
from steel_region_diagnostic import audit_rows


def sample():
    return '\n'.join(f'FWCADIS_DIAG,{phase},7,0,1,0,{hits},{batches},0,1e-8,true'
                     for phase, hits, batches in [('forward', 40, 20), ('adjoint', 0, 0)])


class RegionDiagnosticTests(unittest.TestCase):
    def test_reset_counters_are_valid_only_in_adjoint(self):
        self.assertEqual(audit_rows(sample(), 1, 1)['detectors'][0]['eligibleRegionGroups'], 1)

    def test_missing_forward_phase(self):
        with self.assertRaises(ValueError):
            audit_rows(sample().splitlines()[1], 1, 1)

    def test_duplicate(self):
        with self.assertRaises(ValueError):
            audit_rows(sample() + '\n' + sample(), 1, 1)

    def test_stale_schema(self):
        with self.assertRaises(ValueError):
            audit_rows(sample().replace('adjoint,', ''), 1, 1)

    def test_invalid_counters_flags_and_flux(self):
        for old, new in [('40,20', '0,0'), ('40,20,0', '40,20,1'),
                         ('0,0,0', '0,0,1'), ('1e-8', 'nan'), ('true', 'yes')]:
            with self.subTest(new=new), self.assertRaises(ValueError):
                audit_rows(sample().replace(old, new), 1, 1)

    def test_missing_group(self):
        with self.assertRaises(ValueError):
            audit_rows(sample(), 1, 2)

    def test_small_region_rejection(self):
        log = sample().replace(',40,20,0,', ',20,20,1,').replace(',0,0,0,1e-8', ',0,0,1,1e-8')
        self.assertEqual(audit_rows(log, 1, 1)['detectors'][0]['eligibleRegionGroups'], 0)


if __name__ == '__main__':
    unittest.main()

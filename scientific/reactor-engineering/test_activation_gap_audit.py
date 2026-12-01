"""Reject stale data and incomplete activation regions."""
from pathlib import Path
import tempfile
import unittest
from audit_activation_gap import verify_files,check_case,sha


class ActivationGapAuditTest(unittest.TestCase):
    def test_changed_or_stale_evaluation_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'Ta182_m2.h5';path.write_bytes(b'old evaluation')
            identities={str(path):sha(path)};verify_files(identities)
            path.write_bytes(b'new evaluation')
            with self.assertRaisesRegex(ValueError,'Changed retained input'):verify_files(identities)

    def test_incomplete_and_duplicate_regions_are_rejected(self):
        for indices in (list(range(63)),[0]*64):
            with self.assertRaisesRegex(ValueError,'Incomplete or duplicate'):
                check_case(dict(qualified=False,appIntegrationAllowed=False,regions=[dict(index=i) for i in indices]))


if __name__=='__main__':unittest.main()

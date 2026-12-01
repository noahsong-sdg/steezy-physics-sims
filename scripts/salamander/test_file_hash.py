"""File provenance must not allocate a complete evaluated data file."""
import hashlib
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from radiation_accounting import sha


class FileHashTest(unittest.TestCase):
    def test_known_empty_and_binary_digests_without_whole_file_reads(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'evaluation.bin'
            for data in [b'',b'abc',bytes(range(256))*4097]:
                path.write_bytes(data)
                expected=hashlib.sha256(data).hexdigest()
                with patch.object(Path,'read_bytes',side_effect=AssertionError('Whole file allocated')):
                    self.assertEqual(sha(path),expected)
                    self.assertEqual(sha(str(path)),expected)

    def test_modified_persisted_file_changes_digest(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'evaluation.bin';path.write_bytes(b'old evaluation')
            old=sha(path);path.write_bytes(b'new evaluation')
            self.assertNotEqual(sha(path),old)

    def test_missing_file_still_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(FileNotFoundError):sha(Path(tmp)/'missing')


if __name__=='__main__':unittest.main()

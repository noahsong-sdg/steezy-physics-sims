"""Reject incomplete persisted qualification before starting spatial calls."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


class ExtendedSpatialAdmission(unittest.TestCase):
    def test_incomplete_or_stale_replay_does_not_create_raw_results(self):
        runner = Path(__file__).with_name('check_three_level_extended_spatial.py')
        for count, passing in ((243,243),(244,243),(245,245)):
            with self.subTest(count=count,passing=passing), tempfile.TemporaryDirectory() as directory:
                base = Path(directory)
                (base/'extended-replay-summary.json').write_text(json.dumps(
                    dict(callCount=count,passingCalls=passing)))
                raw = base/'raw'
                result = subprocess.run([sys.executable,str(runner),str(base/'absent-executable'),
                    str(base/'absent-archive'),str(base/'summary.json'),str(raw)],capture_output=True,text=True)
                self.assertNotEqual(result.returncode,0)
                self.assertIn('Require all 244 replay comparisons',result.stderr)
                self.assertFalse(raw.exists())
                self.assertFalse((base/'summary.json').exists())


    def test_verifier_rejects_physical_admission_before_artifact_access(self):
        verifier = Path(__file__).with_name('verify_three_level_extended_spatial.py')
        for physical, app in ((True,False),(False,True)):
            with self.subTest(physical=physical,app=app), tempfile.TemporaryDirectory() as directory:
                base = Path(directory)
                summary = base/'summary.json'
                summary.write_text(json.dumps(dict(physicalValidation=physical,appIntegrationAllowed=app)))
                result = subprocess.run([sys.executable,str(verifier),str(summary),
                    str(base/'absent-raw'),str(base/'absent-archive'),str(base/'absent-executable')],
                    capture_output=True,text=True)
                self.assertNotEqual(result.returncode,0)
                self.assertIn('AssertionError',result.stderr)
                self.assertNotIn('FileNotFoundError',result.stderr)


if __name__ == '__main__':
    unittest.main()

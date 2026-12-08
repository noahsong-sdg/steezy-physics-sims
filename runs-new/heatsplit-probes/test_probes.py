import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class ProbeHelpTest(unittest.TestCase):
    def test_help_does_not_read_or_write_results(self):
        script = Path(__file__).with_name("probes.py")
        with tempfile.TemporaryDirectory() as directory:
            result = subprocess.run(
                [sys.executable, str(script), "--help"],
                cwd=directory,
                capture_output=True,
                text=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("usage:", result.stdout)
            self.assertEqual(list(Path(directory).iterdir()), [])


if __name__ == "__main__":
    unittest.main()

"""Evidence-boundary controls for coupled quadrature runs."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from check_three_level_native_quadrature import parse_state


class CoupledQuadrature(unittest.TestCase):
    def test_incomplete_baseline_cannot_start_a_campaign(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            summary=root/'baseline.json'
            summary.write_text(json.dumps(dict(caseCount=4,passingRequestedCases=4,passingSteps=27,attemptedSteps=27)))
            raw=root/'new-raw'
            result=subprocess.run([sys.executable,str(Path(__file__).with_name('check_three_level_native_quadrature.py')),
                                   str(root/'unused-executable'),str(summary),str(root/'old-raw'),str(root/'summary.json'),str(raw)],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Require complete accepted native baseline',result.stderr)
            self.assertFalse(raw.exists())

    def test_truncated_or_nonfinite_output_is_rejected(self):
        header='residual,escaped\n0,1\ncell,width,p0,p1,p2,y0,y1\n'
        row='0,.125,.8,.1,.1,1,1\n'
        diagnostic,state=parse_state(header+row*8)
        self.assertEqual(state.shape,(8,7))
        self.assertEqual(diagnostic['escaped'],1)
        for invalid in (header+row*7,(header+row*8).replace('.8','NaN',1)):
            with self.assertRaises(ValueError):
                parse_state(invalid)


if __name__=='__main__':
    unittest.main()

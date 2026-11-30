"""Column accounting, screen boundaries, and stale source controls."""
import hashlib
import json
from pathlib import Path
import tempfile
import subprocess
import sys
import unittest

from scipy.constants import Boltzmann

from check_rotor_opacity import campaign, classify, column


class RotorColumn(unittest.TestCase):
    def test_neutral_pressure_and_scaling(self):
        reference=column(10,500,.24,.9241,1)
        expected=10/(Boltzmann*500)*.24*.9241
        self.assertAlmostEqual(reference/expected,1,places=14)
        # The existing pressure already represents neutrals, not total particles.
        self.assertGreater(abs(reference/(expected*.99)-1),.01)
        self.assertAlmostEqual(column(20,500,.24,.9241,1)/reference,2,places=14)
        self.assertAlmostEqual(column(10,500,.48,.9241,1)/reference,2,places=14)
        self.assertAlmostEqual(column(10,500,.24,.9241,.001)/reference,.001,places=14)

    def test_classification_boundaries(self):
        self.assertEqual(classify(.05,.1),'within-doublet-bound')
        self.assertEqual(classify(.1,.11),'needs-profile-overlap')
        self.assertEqual(classify(.10001,.2),'excluded-by-component')
        for lower,upper in [(-1,1),(2,1),(0,float('nan'))]:
            with self.assertRaises(ValueError):
                classify(lower,upper)

    def test_invalid_column_inputs(self):
        for args in [(0,500,1,1,1),(10,0,1,1,1),(10,500,-1,1,1),(10,500,1,2,1),(10,500,1,1,-1),(float('nan'),500,1,1,1)]:
            with self.assertRaises(ValueError):
                column(*args)

    def test_cli_writes_lf_csv(self):
        directory=Path(__file__).resolve().parent
        repo=directory.parents[1]
        with tempfile.TemporaryDirectory() as temporary:
            executable=Path(temporary)/'opacity'
            output=Path(temporary)/'summary.json'
            subprocess.run(['/Users/noahs/.cargo/bin/rustc','--edition=2021','-O',str(directory/'lithium_opacity.rs'),'-o',str(executable)],check=True)
            subprocess.run([sys.executable,str(directory/'check_rotor_opacity.py'),
                            str(repo/'docs/reviews/graduate-lithium-column-20261130/inputs.json'),
                            str(executable),str(output)],cwd=repo,check=True,capture_output=True)
            data=output.with_suffix('.csv').read_bytes()
            self.assertNotIn(b'\r',data)
            result=json.loads(output.read_text())
            self.assertEqual(result['casesSHA256'],hashlib.sha256(data).hexdigest())
            self.assertEqual(result['caseCount'],54)

    def test_stale_default_snapshot(self):
        with tempfile.TemporaryDirectory() as directory:
            source=Path(directory)/'source.ts'
            source.write_text('new defaults')
            inputs=Path(directory)/'inputs.json'
            inputs.write_text(json.dumps(dict(source=str(source),sourceSHA256=hashlib.sha256(b'old defaults').hexdigest())))
            with self.assertRaisesRegex(ValueError,'Stale default-input snapshot'):
                campaign(inputs,Path('/unused'))


if __name__=='__main__':
    unittest.main()

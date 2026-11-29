"""Exercise checkpoint input, numeric output, and snapshot energy recovery."""

from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest

from lammps import lammps
import numpy as np

from check_sic_pilot import check


ROOT = Path(__file__).resolve().parents[2]
POTENTIAL = ROOT / "scientific/antares/sources/SiC_Erhart-Albe.tersoff"


class PilotIOTest(unittest.TestCase):
    def test_rectangular_and_legacy_cubic_counts(self):
        for shape in ([3, 3, 6], [4, 4, 4]):
            with self.subTest(shape=shape), tempfile.TemporaryDirectory() as directory:
                folder = Path(directory)
                run = folder / "run"
                subprocess.run([sys.executable, str(ROOT / "scripts/antares/sic_pilot.py"),
                                "--potential", str(POTENTIAL), "--cells", str(shape[0]),
                                "--longitudinal-cells", str(shape[2]), "--output", str(run),
                                "--equilibration", "1000", "--production", "1000"],
                               check=True, capture_output=True)
                summary = json.loads((run / "summary.json").read_text())
                self.assertEqual(summary["cell_shape"], list(shape))
                self.assertTrue(check(run)["checks"]["expected_atom_count"])
                if shape == [4, 4, 4]:
                    del summary["cell_shape"]
                    (run / "summary.json").write_text(json.dumps(summary))
                    self.assertTrue(check(run)["checks"]["expected_atom_count"])
                else:
                    summary["cell_shape"] = [3, 3, 3]
                    (run / "summary.json").write_text(json.dumps(summary))
                    self.assertFalse(check(run)["checks"]["expected_atom_count"])

    def test_checkpoint_and_energy_recovery(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            initial = folder / "initial.data"
            engine = lammps(cmdargs=["-screen", "none", "-log", "none"])
            try:
                engine.commands_string(f'''units metal
atom_style atomic
lattice diamond 4.36
region box block 0 4 0 4 0 4
create_box 2 box
create_atoms 1 box basis 5 2 basis 6 2 basis 7 2 basis 8 2
mass 1 28.0855
mass 2 12.011
pair_style tersoff
pair_coeff * * "{POTENTIAL}" Si C
velocity all create 1500 829173 mom yes dist gaussian
write_data "{initial}"
''')
            finally:
                engine.close()
            run = folder / "run"
            subprocess.run([sys.executable, str(ROOT / "scripts/antares/sic_pilot.py"),
                            "--potential", str(POTENTIAL), "--initial-state", str(initial),
                            "--output", str(run), "--production", "1000"], check=True, capture_output=True)
            direct = np.loadtxt(run / "nve.dat")
            self.assertEqual(direct.shape, (11, 4))
            self.assertTrue(np.isfinite(direct).all())
            self.assertEqual(direct[0, 0], 0)
            self.assertEqual(direct[-1, 0], 1000)
            subprocess.run([sys.executable, str(ROOT / "scripts/antares/recover_pilot_energy.py"),
                            str(run), str(POTENTIAL)], check=True, capture_output=True)
            recovered = np.loadtxt(run / "nve-recovered.dat")
            np.testing.assert_allclose(recovered, direct[::10], rtol=1e-10, atol=1e-7)


if __name__ == "__main__":
    unittest.main()

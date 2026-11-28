"""Recalculate energy from retained snapshots after the output-format error."""

import argparse
import hashlib
import json
from pathlib import Path
import re

from lammps import lammps
import numpy as np


def recover(run: Path, potential: Path):
    run, potential = run.resolve(), potential.resolve()
    source = (run / "input.lmp").read_text()
    timestep = float(re.search(r"^timestep (\S+)", source, re.M)[1])
    initial = Path(re.search(r'^read_data "([^"]+)"', source, re.M)[1])
    steps = int(re.search(r"^run (\d+)", source, re.M)[1])
    engine = lammps(cmdargs=["-screen", "none", "-log", str(run / "recovery.log")])
    try:
        engine.commands_string(f'''units metal
atom_style atomic
boundary p p p
read_data "{run / 'initial.data'}"
pair_style tersoff
pair_coeff * * "{potential}" Si C
timestep {timestep}
variable temperature equal temp
variable energy equal etotal
variable pressure equal press
fix record all ave/time 1000 1 1000 v_temperature v_energy v_pressure file "{run / 'nve-recovered.dat'}" format " %.15g"
rerun "{run / 'trajectory.lammpstrj'}" dump x y z vx vy vz box yes
''')
        rows = np.loadtxt(run / "nve-recovered.dat")
        assert rows[-1, 0] == steps
        count = int(engine.get_natoms())
        times = rows[:, 0] * timestep
        energy = rows[:, 2]
        summary = {
            "kind": "stability-pilot-not-conductivity",
            "lammps_version": engine.version(),
            "potential_sha256": hashlib.sha256(potential.read_bytes()).hexdigest(),
            "initial_state_sha256": hashlib.sha256(initial.read_bytes()).hexdigest(),
            "cells": 4, "atoms": count, "timestep_fs": timestep * 1000,
            "equilibration_steps": 0, "production_steps": steps,
            "target_temperature_K": 1500,
            "mean_temperature_K": float(rows[:, 1].mean()),
            "mean_pressure_bar": float(rows[:, 3].mean()),
            "final_volume_A3": engine.get_thermo("vol"),
            "energy_range_meV_per_atom": float(np.ptp(energy) * 1000 / count),
            "energy_drift_meV_per_atom_ps": float(np.polyfit(times, energy / count, 1)[0] * 1000),
            "analysis_record": "nve-recovered.dat",
            "recovery_notice": "Energy recalculated from full-precision snapshots every 1000 steps. Dynamics were not repeated.",
        }
        (run / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
        print(json.dumps(summary, indent=2))
    finally:
        engine.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("potential", type=Path)
    args = parser.parse_args()
    recover(args.run, args.potential)

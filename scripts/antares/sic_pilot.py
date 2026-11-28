"""Run a SiC stability pilot. This script does not calculate conductivity."""

import argparse
import hashlib
import json
from pathlib import Path
import platform
import time

import numpy as np
from lammps import lammps


POTENTIAL_HASH = "f883a88f364bcdfce8733d91d6068b2920e9de05ddc99afb78fb914e0278df53"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--potential", required=True, type=Path)
    parser.add_argument("--cells", type=int, default=4)
    parser.add_argument("--longitudinal-cells", type=int,
                        help="Use this cell count along z. The default equals --cells.")
    parser.add_argument("--seed", type=int, default=829173)
    parser.add_argument("--timestep-fs", type=float, default=0.3)
    parser.add_argument("--equilibration", type=int, default=160000)
    parser.add_argument("--production", type=int, default=100000)
    parser.add_argument("--initial-state", type=Path,
                        help="Read saved positions, velocities, and box. Skip equilibration.")
    args = parser.parse_args()
    longitudinal = args.longitudinal_cells if args.longitudinal_cells is not None else args.cells
    if min(args.cells, longitudinal) < 3 or args.production < 1000 or args.equilibration < 1000:
        parser.error("Use at least three cells and 1000 steps per stage.")
    if not 0 < args.timestep_fs <= 0.3:
        parser.error("Use a positive time step no larger than 0.3 fs.")
    potential = args.potential.resolve()
    digest = hashlib.sha256(potential.read_bytes()).hexdigest()
    if digest != POTENTIAL_HASH:
        parser.error("The potential does not match the recorded source hash.")
    initial = args.initial_state.resolve() if args.initial_state else None
    initial_hash = hashlib.sha256(initial.read_bytes()).hexdigest() if initial else None
    args.output.mkdir(parents=True, exist_ok=False)
    output = args.output.resolve()
    engine = lammps(cmdargs=["-log", str(output / "lammps.log"), "-screen", "none"])
    setup = f'''read_data "{initial}"''' if initial else f"""lattice custom 4.36 a1 1 0 0 a2 0 1 0 a3 0 0 1 &
 basis 0 0 0 basis 0 0.5 0.5 basis 0.5 0 0.5 basis 0.5 0.5 0 &
 basis 0.25 0.25 0.25 basis 0.25 0.75 0.75 basis 0.75 0.25 0.75 basis 0.75 0.75 0.25
region box block 0 {args.cells} 0 {args.cells} 0 {longitudinal}
create_box 2 box
create_atoms 1 box basis 5 2 basis 6 2 basis 7 2 basis 8 2
mass 1 28.0855
mass 2 12.011"""
    equilibrate = "" if initial else f"""min_style cg
minimize 1e-12 1e-10 10000 100000
velocity all create 1500 {args.seed} mom yes rot no dist gaussian
fix equilibrate all npt temp 1500 1500 0.03 iso 0 0 0.3
run {args.equilibration}
unfix equilibrate"""
    script = f"""units metal
atom_style atomic
boundary p p p
{setup}
pair_style tersoff
pair_coeff * * "{potential}" Si C
neighbor 2.0 bin
neigh_modify delay 0 every 1 check yes
timestep {args.timestep_fs / 1000}
thermo 1000
thermo_style custom step time atoms temp press vol pe ke etotal
thermo_modify format float %.15g
{equilibrate}
reset_timestep 0
write_data "{output / 'initial.data'}"
fix integrate all nve
variable temperature equal temp
variable energy equal etotal
variable pressure equal press
fix record all ave/time 100 1 100 v_temperature v_energy v_pressure file "{output / 'nve.dat'}" format " %.15g"
dump trajectory all custom 1000 "{output / 'trajectory.lammpstrj'}" id type x y z vx vy vz
dump_modify trajectory sort id format float %.15g
run {args.production}
write_data "{output / 'final.data'}"
"""
    (output / "input.lmp").write_text(script)
    started = time.monotonic()
    try:
        engine.commands_string(script)
        elapsed = time.monotonic() - started
        samples = np.loadtxt(output / "nve.dat")
        atoms = int(engine.get_natoms())
        energy = samples[:, 2]
        times_ps = samples[:, 0] * args.timestep_fs / 1000
        drift = np.polyfit(times_ps, energy / atoms, 1)[0]
        result = {
            "kind": "stability-pilot-not-conductivity",
            "lammps_version": engine.version(),
            "python": platform.python_version(),
            "potential_sha256": digest,
            "cells": args.cells,
            "cell_shape": [args.cells, args.cells, longitudinal],
            "atoms": atoms,
            "seed": None if initial else args.seed,
            "initial_state_sha256": initial_hash,
            "timestep_fs": args.timestep_fs,
            "equilibration_steps": 0 if initial else args.equilibration,
            "production_steps": args.production,
            "target_temperature_K": 1500,
            "mean_temperature_K": float(samples[:, 1].mean()),
            "mean_pressure_bar": float(samples[:, 3].mean()),
            "final_volume_A3": engine.get_thermo("vol"),
            "energy_range_meV_per_atom": float(np.ptp(energy) * 1000 / atoms),
            "energy_drift_meV_per_atom_ps": float(drift * 1000),
            "elapsed_seconds": elapsed,
            "total_steps_per_second": ((0 if initial else args.equilibration) + args.production) / elapsed,
        }
        (output / "summary.json").write_text(json.dumps(result, indent=2) + "\n")
        print(json.dumps(result, indent=2))
    finally:
        engine.close()


if __name__ == "__main__":
    main()

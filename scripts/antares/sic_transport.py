"""Run a periodic SiC reservoir-energy transport pilot. Retain all stages."""

import argparse
import hashlib
import json
from pathlib import Path
import time

from lammps import lammps
import numpy as np

from sic_pilot import POTENTIAL_HASH


def reservoir_bounds(zlo, length, width=None):
    """Keep the reservoirs inside the bins excluded by the declared profile fit."""
    width = length / 12 if width is None else width
    if not 0 < width <= length / 12:
        raise ValueError('Reservoir width must be positive and no greater than one twelfth of the box length.')
    return zlo + width, zlo + length / 2, zlo + length / 2 + width


def remove_carbon_vacancy(engine, execute):
    """Remove one carbon near the first path midpoint, away from both baths."""
    count = int(engine.get_natoms())
    ids = np.ctypeslib.as_array(engine.gather_atoms('id', 0, 1), shape=(count,)).copy()
    species = np.ctypeslib.as_array(engine.gather_atoms('type', 0, 1), shape=(count,)).copy()
    positions = np.ctypeslib.as_array(engine.gather_atoms('x', 1, 3), shape=(count * 3,)).reshape(count, 3).copy()
    lo, hi, *_ = engine.extract_box()
    target = np.array(lo) + (np.array(hi) - lo) * [.5, .5, .25]
    candidates = np.flatnonzero(species == 2)
    selected = candidates[np.argmin(np.sum((positions[candidates] - target) ** 2, axis=1))]
    atom_id = int(ids[selected])
    execute(f'group vacancy_atom id {atom_id}\ndelete_atoms group vacancy_atom compress yes\ngroup vacancy_atom delete')
    if int(engine.get_natoms()) != count - 1:
        raise ValueError('Carbon-vacancy creation must remove exactly one atom.')
    return {'species': 'C', 'count': 1, 'original_lattice_sites': count,
            'fraction_of_original_sites': 1 / count, 'removed_atom_id': atom_id,
            'identity_basis': 'initial perfect lattice before atom-ID compaction',
            'initial_position_A': positions[selected].tolist(),
            'selection': 'carbon nearest the first periodic heat-path midpoint'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--potential', type=Path, required=True)
    parser.add_argument('--timestep-fs', type=float, default=0.075)
    parser.add_argument('--transverse', type=int, default=3)
    parser.add_argument('--length', type=int, default=12)
    parser.add_argument('--seed', type=int, default=829173)
    parser.add_argument('--half-difference', type=float, default=100)
    parser.add_argument('--reservoir-damping-ps', type=float, default=0.1)
    parser.add_argument('--reservoir-width-A', type=float, help='Fixed physical width; default: one twelfth of the prepared box length.')
    parser.add_argument('--equilibration', type=int, default=160000)
    parser.add_argument('--relaxation', type=int, default=80000)
    parser.add_argument('--drive', type=int, default=200000)
    parser.add_argument('--measurement', type=int, default=400000)
    parser.add_argument('--carbon-vacancy', action='store_true', help='Remove one carbon before relaxation; retain its original site identity.')
    args = parser.parse_args()
    if not 0 < args.timestep_fs < float('inf'):
        parser.error('Use a finite positive integration time step in fs.')
    if args.transverse < 2 or args.length < 4 or args.length % 2:
        parser.error('Use at least two transverse cells and an even length of at least four cells.')
    if not 0 < args.half_difference < 300:
        parser.error('Use a positive half-difference below 300 K.')
    if args.reservoir_width_A is not None and not 0 < args.reservoir_width_A < float('inf'):
        parser.error('Use a finite positive reservoir width in angstrom.')
    if not 0 < args.reservoir_damping_ps < float('inf'):
        parser.error('Use a finite positive reservoir damping time in ps.')
    stages = [args.equilibration, args.relaxation, args.drive, args.measurement]
    if any(n < 10000 or n % 10000 for n in stages):
        parser.error('Each stage must contain a positive multiple of 10000 steps.')
    potential = args.potential.resolve()
    digest = hashlib.sha256(potential.read_bytes()).hexdigest()
    if digest != POTENTIAL_HASH:
        parser.error('The potential does not match the recorded source hash.')
    args.output.mkdir(parents=True, exist_ok=False)
    output = args.output.resolve()
    config = vars(args) | {'output': str(output), 'potential': str(potential),
                           'potential_sha256': digest, 'timestep_fs': args.timestep_fs}
    (output / 'config.json').write_text(json.dumps(config, indent=2) + '\n')
    engine = lammps(cmdargs=['-screen', 'none', '-log', str(output / 'lammps.log')])
    script_path = output / 'input.lmp'
    script_path.write_text('')

    def execute(script):
        with script_path.open('a') as stream:
            stream.write(script + '\n')
        engine.commands_string(script)

    started = time.monotonic()
    try:
        execute(f'''units metal
atom_style atomic
boundary p p p
lattice diamond 4.36
region box block 0 {args.transverse} 0 {args.transverse} 0 {args.length}
create_box 2 box
create_atoms 1 box basis 5 2 basis 6 2 basis 7 2 basis 8 2
mass 1 28.0855
mass 2 12.011
pair_style tersoff
pair_coeff * * "{potential}" Si C
neighbor 2.0 bin
neigh_modify delay 0 every 1 check yes
timestep {args.timestep_fs / 1000:.16g}
thermo 1000
thermo_style custom step time atoms temp press vol etotal
thermo_modify format float %.15g
''')
        vacancy = None
        if args.carbon_vacancy:
            execute(f'write_data "{output / "vacancy-perfect-lattice.data"}"')
            vacancy = remove_carbon_vacancy(engine, execute)
            execute(f'write_data "{output / "vacancy-initial.data"}"')
        execute(f'''
min_style cg
minimize 1e-12 1e-10 10000 100000
reset_timestep 0
velocity all create 1500 {args.seed} mom yes rot no dist gaussian
variable volume equal vol
variable temperature equal temp
variable pressure equal press
variable energy equal etotal
fix sample all ave/time 1000 1 1000 v_volume v_temperature v_pressure file "{output / 'npt.dat'}" format " %.15g"
fix equilibrate all npt temp 1500 1500 0.03 iso 0 0 0.3
run {args.equilibration}
unfix equilibrate
unfix sample
''')
        npt = np.loadtxt(output / 'npt.dat')
        mean_volume = float(npt[npt[:, 0] >= args.equilibration / 2, 1].mean())
        scale = (mean_volume / engine.get_thermo('vol')) ** (1 / 3)
        execute(f'''change_box all x scale {scale:.17g} y scale {scale:.17g} z scale {scale:.17g} remap
reset_timestep 0
fix sample all ave/time 1000 1 1000 v_volume v_temperature v_pressure file "{output / 'nvt.dat'}" format " %.15g"
fix relax all nvt temp 1500 1500 0.03
run {args.relaxation}
unfix relax
unfix sample
write_data "{output / 'prepared.data'}"
''')
        nvt = np.loadtxt(output / 'nvt.dat')
        boxlo, boxhi, *_ = engine.extract_box()
        length = boxhi[2] - boxlo[2]
        hot_end, cold_start, cold_end = reservoir_bounds(boxlo[2], length, args.reservoir_width_A)
        execute(f'''region hot_slab block INF INF INF INF {boxlo[2]:.17g} {hot_end:.17g} units box
region cold_slab block INF INF INF INF {cold_start:.17g} {cold_end:.17g} units box
group hot region hot_slab
group cold region cold_slab
compute hot_temperature hot temp
compute cold_temperature cold temp
fix integrate all nve
fix hot_bath hot langevin {1500 + args.half_difference} {1500 + args.half_difference} {args.reservoir_damping_ps} {args.seed + 1} tally yes zero yes
fix cold_bath cold langevin {1500 - args.half_difference} {1500 - args.half_difference} {args.reservoir_damping_ps} {args.seed + 2} tally yes zero yes
thermo_style custom step time temp press etotal c_hot_temperature c_cold_temperature f_hot_bath f_cold_bath econserve
thermo_modify format float %.15g
reset_timestep 0
run {args.drive}
reset_timestep 0
write_data "{output / 'measurement-initial.data'}"
variable hot_temperature equal c_hot_temperature
variable cold_temperature equal c_cold_temperature
variable conserved equal econserve
fix energy_record all ave/time 1000 1 1000 v_temperature v_energy v_pressure f_hot_bath f_cold_bath v_hot_temperature v_cold_temperature v_conserved file "{output / 'energy.dat'}" format " %.15g"
compute slices all chunk/atom bin/1d z lower 0.041666666666666664 units reduced
fix profile all ave/chunk 100 100 10000 slices temp vx vy vz ave one file "{output / 'temperature.profile'}" format " %.15g"
dump snapshots all custom 10000 "{output / 'trajectory.lammpstrj'}" id type x y z vx vy vz
dump_modify snapshots sort id format float %.15g
run {args.measurement}
write_data "{output / 'final.data'}"
''')
        late = nvt[nvt[:, 0] >= args.relaxation / 2]
        metadata = config | {
            'kind': 'sic-reservoir-transport-pilot-v1',
            'lammps_version': engine.version(), 'atoms': int(engine.get_natoms()),
            'mean_equilibrated_volume_A3': mean_volume,
            'fixed_volume_mean_temperature_K': float(late[:, 2].mean()),
            'fixed_volume_mean_pressure_bar': float(late[:, 3].mean()),
            'box_lengths_A': [boxhi[i] - boxlo[i] for i in range(3)],
            'reservoir_membership': 'fixed atom groups selected from the prepared slabs',
            'reservoir_width_A': hot_end - boxlo[2],
            'vacancy': vacancy,
            'elapsed_seconds': time.monotonic() - started,
        }
        (output / 'metadata.json').write_text(json.dumps(metadata, indent=2) + '\n')
        print(json.dumps(metadata, indent=2))
    finally:
        engine.close()


if __name__ == '__main__':
    main()

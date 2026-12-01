"""Benchmark MPI force throughput in NVE; this is not transport qualification."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

import numpy as np


def benchmark(state, potential, output, steps=10000, repeats=3):
    if type(steps) is not int or steps <= 0 or type(repeats) is not int or repeats <= 0:
        raise ValueError('Steps and repeats must be positive integers.')
    state, potential = Path(state).resolve(strict=True), Path(potential).resolve(strict=True)
    output = Path(output).resolve()
    binaries = Path(sys.executable).parent
    mpiexec, lmp = binaries / 'mpiexec', binaries / 'lmp'
    if not mpiexec.is_file() or not lmp.is_file():
        raise ValueError('Use the Python environment containing sibling mpiexec and lmp executables.')
    if any('"' in str(p) or '\n' in str(p) for p in (state, potential, output)):
        raise ValueError('LAMMPS paths must not contain quotes or newlines.')
    output.mkdir(parents=True, exist_ok=False)
    reference_force = None
    reference_energy = None
    results = []
    for repeat in range(repeats):
        for ranks in (1, 2, 4):
            folder = output / f'repeat-{repeat}-ranks-{ranks}'
            folder.mkdir()
            script = f'''units metal
atom_style atomic
boundary p p p
read_data "{state}"
mass 1 28.0855
mass 2 12.011
pair_style tersoff
pair_coeff * * "{potential}" Si C
neighbor 2.0 bin
neigh_modify delay 0 every 1 check yes
timestep 0.000075
thermo {steps}
thermo_style custom step temp pe ke etotal
thermo_modify format float %.17g
fix integrate all nve
run 0
write_dump all custom "{folder / 'initial-force.dump'}" id type fx fy fz modify sort id format float %.17g
run {steps}
'''
            (folder / 'input.lmp').write_text(script)
            command = [str(mpiexec), '-n', str(ranks), str(lmp), '-screen', 'none',
                       '-log', str(folder / 'lammps.log'), '-in', str(folder / 'input.lmp')]
            with (folder / 'process.log').open('w') as stream:
                subprocess.run(command, stdout=stream, stderr=subprocess.STDOUT, check=True)
            log = (folder / 'lammps.log').read_text()
            timings = re.findall(r'Loop time of ([\d.eE+-]+) on (\d+) procs for (\d+) steps', log)
            if not timings or int(timings[-1][1]) != ranks or int(timings[-1][2]) != steps:
                raise ValueError('The LAMMPS log does not confirm the requested measurement.')
            seconds = float(timings[-1][0])
            if not np.isfinite(seconds) or seconds <= 0:
                raise ValueError('Measurement time must be finite and positive.')
            force = np.loadtxt(folder / 'initial-force.dump', skiprows=9)
            if force.ndim != 2 or force.shape[1] != 5 or not np.isfinite(force).all():
                raise ValueError('Initial force dump is malformed.')
            if not np.array_equal(force[:, 0], np.arange(1, len(force) + 1)):
                raise ValueError('Force dump must contain each contiguous atom ID exactly once.')
            thermo = []
            for line in log.splitlines():
                columns = line.split()
                if len(columns) == 5 and columns[0] in ('0', str(steps)):
                    try:
                        thermo.append([float(value) for value in columns])
                    except ValueError:
                        pass
            if len(thermo) < 2 or thermo[0][0] != 0 or thermo[-1][0] != steps or not np.isfinite(thermo).all():
                raise ValueError('The LAMMPS log does not contain finite initial and final energies.')
            if reference_force is None:
                reference_force, reference_energy = force, thermo[0][2]
            if force.shape != reference_force.shape or not np.array_equal(force[:, :2], reference_force[:, :2]):
                raise ValueError('MPI force comparisons must retain atom identity and species.')
            result = {'repeat': repeat, 'mpi_ranks': ranks, 'steps': steps,
                      'elapsed_seconds': seconds, 'steps_per_second': steps / seconds,
                      'initial_max_abs_force_difference_eV_A': float(np.max(abs(force[:, 2:] - reference_force[:, 2:]))),
                      'initial_potential_energy_difference_eV': thermo[0][2] - reference_energy,
                      'total_energy_drift_eV_atom': (thermo[-1][4] - thermo[0][4]) / len(force),
                      'thermo': thermo, 'command': command}
            results.append(result)
            print(json.dumps(result), flush=True)
    report = {'scope': 'NVE force-throughput benchmark only; not reservoir transport qualification. Concurrent machine load can affect timings.',
              'state': str(state), 'state_sha256': hashlib.sha256(state.read_bytes()).hexdigest(),
              'potential': str(potential), 'potential_sha256': hashlib.sha256(potential.read_bytes()).hexdigest(),
              'steps': steps, 'repeats': repeats, 'results': results,
              'mpi_environment': {k: v for k, v in os.environ.items() if k.startswith(('FI_', 'MPIR_', 'HYDRA_'))},
              'median_steps_per_second': {str(n): float(np.median([r['steps_per_second'] for r in results if r['mpi_ranks'] == n])) for n in (1, 2, 4)}}
    (output / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('state', 'potential', 'output'):
        parser.add_argument('--' + name, type=Path, required=True)
    parser.add_argument('--steps', type=int, default=10000)
    parser.add_argument('--repeats', type=int, default=3)
    args = parser.parse_args()
    if args.steps <= 0 or args.repeats <= 0:
        parser.error('Steps and repeats must be positive integers.')
    benchmark(args.state, args.potential, args.output, args.steps, args.repeats)


if __name__ == '__main__':
    main()

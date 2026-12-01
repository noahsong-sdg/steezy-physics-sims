"""Isolated NVE force-kernel timing; never a transport qualification result."""
import hashlib
import json
import os
from pathlib import Path
import platform
import time
import numpy as np
from lammps import lammps

root = Path(__file__).resolve().parents[3]
out = Path(__file__).resolve().parent
state = root / 'scientific/antares/runs/transport-l12-480ps-seed829173/measurement-initial.data'
potential = root / 'scientific/antares/sources/SiC_Erhart-Albe.tersoff'
reference = None
results = []
for repeat, style, threads in [(r, s, 1) for r in range(3) for s in ('tersoff', 'tersoff/omp')]:
    name = style.replace('/', '-') + f'-{threads}-repeat{repeat}'
    engine = lammps(cmdargs=['-screen', 'none', '-log', str(out / f'{name}.log')])
    try:
        if style.endswith('/omp'):
            engine.command(f'package omp {threads}')
        engine.commands_string(f'''units metal
atom_style atomic
boundary p p p
read_data "{state}"
mass 1 28.0855
mass 2 12.011
''')
        engine.commands_string(f'''pair_style {style}
pair_coeff * * "{potential}" Si C
neighbor 2.0 bin
neigh_modify delay 0 every 1 check yes
timestep 0.000075
thermo 10000
thermo_style custom step temp pe ke etotal
fix integrate all nve
run 0
''')
        count = int(engine.get_natoms())
        force = np.ctypeslib.as_array(engine.gather_atoms('f', 1, 3), shape=(3 * count,)).copy()
        initial_energy = engine.get_thermo('pe')
        initial_total = engine.get_thermo('etotal')
        if reference is None:
            reference = (force, initial_energy)
        started = time.perf_counter()
        engine.command('run 10000')
        elapsed = time.perf_counter() - started
        result = {'repeat': repeat, 'style': style, 'requested_threads': threads, 'elapsed_seconds': elapsed,
                  'steps_per_second': 10000 / elapsed,
                  'initial_potential_energy_eV': initial_energy,
                  'initial_max_abs_force_difference_eV_A': float(np.max(np.abs(force - reference[0]))),
                  'initial_potential_energy_difference_eV': initial_energy - reference[1],
                  'total_energy_drift_eV_atom': (engine.get_thermo('etotal') - initial_total) / count,
                  'final_temperature_K': engine.get_thermo('temp'),
                  'lammps_version': engine.version(),
                  'mpi_support': engine.has_mpi_support,
                  'accelerator_config': engine.accelerator_config}
        results.append(result)
        print(json.dumps(result), flush=True)
    finally:
        engine.close()
report = {'scope': 'Isolated 10000-step NVE timing; no reservoir controls, no transport result, concurrent production load present.',
          'machine': platform.machine(), 'platform': platform.platform(), 'logical_cpus': os.cpu_count(),
          'state_sha256': hashlib.sha256(state.read_bytes()).hexdigest(),
          'potential_sha256': hashlib.sha256(potential.read_bytes()).hexdigest(), 'results': results}
(out / 'tersoff-benchmark.json').write_text(json.dumps(report, indent=2) + '\n')

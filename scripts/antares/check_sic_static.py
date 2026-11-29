"""Compare zero-temperature 3C-SiC properties with Erhart-Albe Table XII."""

import argparse
import hashlib
import json
from pathlib import Path

from lammps import lammps
import numpy as np

from sic_pilot import POTENTIAL_HASH

EV_A3_TO_GPA = 160.2176634


def energy_bulk_modulus(volumes, energies, equilibrium_volume):
    coefficients = np.polyfit(volumes - equilibrium_volume, energies, 2)
    return float(2 * coefficients[0] * equilibrium_volume * EV_A3_TO_GPA)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--potential', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    potential = args.potential.resolve()
    if hashlib.sha256(potential.read_bytes()).hexdigest() != POTENTIAL_HASH:
        parser.error('The potential does not match the source hash.')
    args.output.mkdir(parents=True, exist_ok=False)
    folder = args.output.resolve()
    engine = lammps(cmdargs=['-screen', 'none', '-log', str(folder / 'lammps.log')])
    script_path = folder / 'input.lmp'
    script_path.write_text('')

    def execute(script):
        with script_path.open('a') as stream:
            stream.write(script + '\n')
        engine.commands_string(script)

    try:
        execute(f'''units metal
atom_style atomic
boundary p p p
lattice diamond 4.36
region box block 0 3 0 3 0 3
create_box 2 box
create_atoms 1 box basis 5 2 basis 6 2 basis 7 2 basis 8 2
mass 1 28.0855
mass 2 12.011
pair_style tersoff
pair_coeff * * "{potential}" Si C
neighbor 2.0 bin
neigh_modify delay 0 every 1 check yes
thermo_style custom step pe press vol
thermo_modify format float %.15g
fix relax all box/relax iso 0 vmax 0.001
min_style cg
minimize 1e-14 1e-10 10000 100000
unfix relax
run 0
write_data "{folder / 'equilibrium.data'}"
''')
        atoms = int(engine.get_natoms())
        volume = float(engine.get_thermo('vol'))
        energy = float(engine.get_thermo('pe'))
        lattice = (volume / 27) ** (1 / 3)
        samples = []
        for strain in [-.004, -.002, -.001, -.0005, 0, .0005, .001, .002, .004]:
            scale = (1 + strain) ** (1 / 3)
            execute(f'change_box all x scale {scale:.17g} y scale {scale:.17g} z scale {scale:.17g} remap\nrun 0')
            samples.append([strain, engine.get_thermo('vol'), engine.get_thermo('pe'), engine.get_thermo('press')])
            inverse = 1 / scale
            execute(f'change_box all x scale {inverse:.17g} y scale {inverse:.17g} z scale {inverse:.17g} remap\nrun 0')
        samples = np.array(samples)
        np.savetxt(folder / 'volume-scan.dat', samples,
                   header='fractional_volume_strain volume_A3 potential_energy_eV pressure_bar')
        moduli = []
        for step in [.001, .0005]:
            minus = samples[np.isclose(samples[:, 0], -step)][0]
            plus = samples[np.isclose(samples[:, 0], step)][0]
            moduli.append(float(-(plus[3] - minus[3]) / (2 * step) * 1e-4))
        inner = samples[abs(samples[:, 0]) <= .002]
        energy_modulus = energy_bulk_modulus(inner[:, 1], inner[:, 2], volume)
        checks = {
            'lattice_parameter': abs(lattice - 4.359) <= .002,
            'cohesive_energy': abs(energy / atoms + 6.340) <= .002,
            'bulk_modulus': all(abs(value - 224) <= 2 for value in moduli),
            'strain_convergence': abs(moduli[0] - moduli[1]) <= .1,
            'energy_pressure_agreement': abs(energy_modulus - moduli[-1]) <= .1,
        }
        result = {'kind': 'sic-static-source-check-v1', 'scope': 'Potential implementation check; not conductivity validation',
                  'source': 'Erhart and Albe, PRB 71 035211 (2005), Table XII, This work',
                  'potential_sha256': POTENTIAL_HASH, 'lammps_version': engine.version(),
                  'atoms': atoms, 'lattice_parameter_A': lattice, 'cohesive_energy_eV_per_atom': energy / atoms,
                  'bulk_moduli_pressure_GPa': moduli, 'volume_strains': [.001, .0005],
                  'bulk_modulus_energy_GPa': energy_modulus, 'checks': checks}
        (folder / 'verification.json').write_text(json.dumps(result, indent=2) + '\n')
        print(json.dumps(result, indent=2))
        return 0 if all(checks.values()) else 1
    finally:
        engine.close()


if __name__ == '__main__':
    raise SystemExit(main())

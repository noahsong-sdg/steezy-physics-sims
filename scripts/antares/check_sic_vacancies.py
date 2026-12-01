"""Check neutral vacancy energies against Erhart-Albe equation 10 and Table XIV."""

import argparse
import hashlib
import json
from pathlib import Path

from lammps import lammps
import numpy as np

from sic_pilot import POTENTIAL_HASH


def bulk_input(composition, cells):
    lattice, creation = {
        'Si': (5.43, '1 box'), 'C': (3.57, '2 box'),
        'SiC': (4.36, '1 box basis 5 2 basis 6 2 basis 7 2 basis 8 2'),
    }[composition]
    return f'''clear
units metal
atom_style atomic
boundary p p p
lattice diamond {lattice}
region box block 0 {cells} 0 {cells} 0 {cells}
create_box 2 box
create_atoms {creation}
mass 1 28.0855
mass 2 12.011'''


def formation_energy(defect_energy, perfect_energy, perfect_atoms, removed_type, mu_si, mu_c):
    mu_sic = 2 * perfect_energy / perfect_atoms
    chemical_potential = (mu_sic + (mu_si - mu_c) * (1 if removed_type == 1 else -1)) / 2
    return defect_energy - perfect_energy + chemical_potential


def relaxation_input(folder, name):
    return f'''write_data "{folder / (name + '-initial.data')}"
fix cell all box/relax iso 0 vmax 0.001
min_style cg
minimize 0 1e-8 10000 200000
unfix cell
run 0
write_data "{folder / (name + '-final.data')}"'''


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
    input_path = folder / 'input.lmp'
    input_path.write_text('')

    def execute(script):
        with input_path.open('a') as stream:
            stream.write(script + '\n')
        engine.commands_string(script)

    def interactions():
        execute(f'''pair_style tersoff
pair_coeff * * "{potential}" Si C
neighbor 2.0 bin
neigh_modify delay 0 every 1 check yes
thermo_style custom step pe press vol
thermo_modify format float %.15g''')

    def relax(name):
        execute(relaxation_input(folder, name))
        atoms = int(engine.get_natoms())
        forces = engine.numpy.extract_atom('f')[:atoms]
        types = engine.numpy.extract_atom('type')[:atoms]
        return {'energy_eV': float(engine.get_thermo('pe')), 'volume_A3': float(engine.get_thermo('vol')),
                'pressure_bar': float(engine.get_thermo('press')),
                'maximum_force_eV_per_A': float(np.linalg.norm(forces, axis=1).max()),
                'atoms': atoms, 'species_counts': [int((types == kind).sum()) for kind in [1, 2]]}

    def bulk(name, cells, composition):
        execute(bulk_input(composition, cells))
        interactions()
        return relax(name)

    try:
        silicon = bulk('silicon', 3, 'Si')
        carbon = bulk('diamond-carbon', 3, 'C')
        mu_si, mu_c = [r['energy_eV'] / r['atoms'] for r in [silicon, carbon]]
        records, perfects = [], {}
        for cells in [3, 4, 5]:
            name = f'perfect-{cells}'
            perfect = bulk(name, cells, 'SiC')
            perfects[str(cells)] = perfect
            for kind in [2, 1]:
                for seed in [0, 829173, 829174]:
                    execute(f'''clear
units metal
atom_style atomic
boundary p p p
read_data "{folder / (name + '-final.data')}"''')
                    interactions()
                    atoms = int(engine.get_natoms())
                    positions = engine.numpy.extract_atom('x')[:atoms].copy()
                    types = engine.numpy.extract_atom('type')[:atoms].copy()
                    ids = engine.numpy.extract_atom('id')[:atoms].copy()
                    lo, hi, *_ = engine.extract_box()
                    center = (np.array(lo) + np.array(hi)) / 2
                    candidates = np.flatnonzero(types == kind)
                    chosen = candidates[np.argmin(np.linalg.norm(positions[candidates] - center, axis=1))]
                    execute(f'group vacancy id {int(ids[chosen])}\ndelete_atoms group vacancy compress yes')
                    if seed:
                        execute(f'displace_atoms all random 0.01 0.01 0.01 {seed} units box')
                    result = relax(f'vacancy-{kind}-{cells}-{seed}')
                    result |= {'cells': cells, 'removed_type': kind, 'displacement_seed': seed,
                               'removed_position_A': positions[chosen].tolist(),
                               'formation_energy_eV': formation_energy(result['energy_eV'], perfect['energy_eV'],
                                                                       perfect['atoms'], kind, mu_si, mu_c)}
                    records.append(result)
        minima = {str(kind): [min((r for r in records if r['cells'] == cells and r['removed_type'] == kind),
                                 key=lambda r: r['formation_energy_eV']) for cells in [3, 4, 5]] for kind in [2, 1]}
        structures = [silicon, carbon, *perfects.values(), *records]
        checks = {
            'finite_records': all(np.isfinite([r['energy_eV'], r['volume_A3'], r['pressure_bar'], r['maximum_force_eV_per_A']]).all() for r in structures),
            'relaxed_pressure': all(abs(r['pressure_bar']) < 1 for r in structures),
            'relaxed_forces': all(r['maximum_force_eV_per_A'] < 1e-5 for r in structures),
            'atom_counts': all(r['atoms'] == 8 * r['cells'] ** 3 - 1 for r in records),
            'species_counts': all(r['species_counts'] == [4*r['cells']**3-int(r['removed_type']==kind) for kind in [1, 2]] for r in records),
            'size_convergence': all(abs(rows[-1]['formation_energy_eV']-rows[-2]['formation_energy_eV']) <= .02 for rows in minima.values()),
            'carbon_table_agreement': abs(minima['2'][-1]['formation_energy_eV']-1.93) <= .05,
            'silicon_table_agreement': abs(minima['1'][-1]['formation_energy_eV']-4.55) <= .05,
        }
        report = {'kind': 'sic-vacancy-source-check-v1', 'scope': 'Zero-temperature potential check; not defect transport or DFT validation.',
                  'source': 'Erhart and Albe, PRB 71 035211 (2005), equation 10, Table XIV w/o column; Delta mu = 0',
                  'potential_sha256': POTENTIAL_HASH, 'lammps_version': engine.version(),
                  'elemental_chemical_potentials_eV_per_atom': {'Si': mu_si, 'C': mu_c},
                  'perfect_cells': perfects, 'records': records, 'minima': minima, 'checks': checks}
        (folder / 'verification.json').write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
        print(json.dumps({'checks': checks, 'minima_eV': {kind: [r['formation_energy_eV'] for r in rows] for kind, rows in minima.items()}}, indent=2))
        return 0 if all(checks.values()) else 1
    finally:
        engine.close()


if __name__ == '__main__':
    raise SystemExit(main())

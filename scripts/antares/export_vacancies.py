"""Export actual relaxed vacancy structures without time or temperature frames."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np


def read_structure(path, expected_counts):
    lines = path.read_text().splitlines()
    bounds = []
    for axis in 'xyz':
        row = next(line for line in lines if line.endswith(f'{axis}lo {axis}hi'))
        bounds.append([float(value) for value in row.split()[:2]])
    start = lines.index('Atoms # atomic') + 1
    rows = []
    for line in lines[start:]:
        fields = line.split()
        if not fields:
            continue
        if not fields[0].isdigit():
            break
        rows.append([int(fields[0]), int(fields[1]), *map(float, fields[2:5])])
    rows.sort(key=lambda row: row[0])
    if (len({row[0] for row in rows}) != len(rows)
            or any(row[1] not in [1, 2] for row in rows)
            or [sum(row[1] == kind for row in rows) for kind in [1, 2]] != expected_counts
            or not np.isfinite(bounds).all() or any(hi <= lo for lo, hi in bounds)
            or not np.isfinite([row[2:] for row in rows]).all()):
        raise ValueError('The structure does not match its verified atom counts or finite geometry.')
    return {'boundsA': bounds, 'species': [row[1] for row in rows],
            'positionsA': [row[2:] for row in rows],
            'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}


def export(run, target):
    report_path = run / 'verification.json'
    report = json.loads(report_path.read_text())
    checks = ['finite_records', 'relaxed_pressure', 'relaxed_forces', 'atom_counts',
              'species_counts', 'size_convergence', 'carbon_table_agreement', 'silicon_table_agreement']
    if (report.get('kind') != 'sic-vacancy-source-check-v1'
            or not isinstance(report.get('checks'), dict)
            or any(type(report['checks'].get(key)) is not bool for key in checks)):
        raise ValueError('Use a complete vacancy verification record.')
    references = report['elemental_chemical_potentials_eV_per_atom']
    structures = []
    for kind in [2, 1]:
        record = report['minima'][str(kind)][-1]
        cells, seed = record['cells'], record['displacement_seed']
        stem = f'vacancy-{kind}-{cells}-{seed}'
        perfect_energy = report['perfect_cells'][str(cells)]['energy_eV']
        mu_sic = 2 * perfect_energy / (8*cells**3)
        chemical_potential = (mu_sic + (references['Si'] - references['C']) * (1 if kind == 1 else -1)) / 2
        formation = record['energy_eV'] - perfect_energy + chemical_potential
        if not np.isfinite([perfect_energy, record['energy_eV'], chemical_potential, formation]).all() or abs(formation - record['formation_energy_eV']) > 1e-8:
            raise ValueError('The raw energy terms do not reproduce the recorded formation energy.')
        structures.append({
            'removedType': kind, 'cells': cells, 'displacementSeed': seed,
            'removedPositionA': record['removed_position_A'],
            'formationEnergyEV': record['formation_energy_eV'],
            'formationTerms': {'perfectEnergyEV': perfect_energy, 'defectEnergyEV': record['energy_eV'],
                               'chemicalPotentialEV': chemical_potential},
            'initial': read_structure(run / f'{stem}-initial.data', record['species_counts']),
            'relaxed': read_structure(run / f'{stem}-final.data', record['species_counts']),
            'perfect': read_structure(run / f'perfect-{cells}-final.data', [4*cells**3]*2),
        })
    result = {'kind': 'sic-static-vacancies-v1', 'source': report['source'],
              'scope': report['scope'], 'checks': report['checks'],
              'potentialSha256': report['potential_sha256'],
              'verificationSha256': hashlib.sha256(report_path.read_bytes()).hexdigest(),
              'elementalChemicalPotentialsEVPerAtom': references, 'structures': structures}
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, separators=(',', ':'), allow_nan=False) + '\n')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run', type=Path)
    parser.add_argument('target', type=Path)
    args = parser.parse_args()
    export(args.run, args.target)

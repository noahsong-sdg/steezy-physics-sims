"""Check static structure identity, ordering, counts, and malformed records."""

import json
from pathlib import Path
import tempfile
import unittest

from export_vacancies import read_structure, export


class VacancyExportTest(unittest.TestCase):
    def test_energy_terms_use_independent_species_references(self):
        with tempfile.TemporaryDirectory() as directory:
            run = Path(directory)
            def structure(name, species):
                atoms = ''.join(f'{i+1} {kind} {i/10} 0 0 0 0 0\n' for i, kind in enumerate(species))
                (run / name).write_text(f'{len(species)} atoms\n0 1 xlo xhi\n0 1 ylo yhi\n0 1 zlo zhi\n\nAtoms # atomic\n\n' + atoms)
            structure('perfect-1-final.data', [1]*4 + [2]*4)
            minima = {}
            for kind, energy, formation in [(2, -65, 4), (1, -68, 3)]:
                counts = [4-int(kind==1), 4-int(kind==2)]
                for phase in ['initial', 'final']:
                    structure(f'vacancy-{kind}-1-0-{phase}.data', [1]*counts[0] + [2]*counts[1])
                minima[str(kind)] = [{'cells': 1, 'displacement_seed': 0, 'removed_position_A': [.5]*3,
                                     'energy_eV': energy, 'formation_energy_eV': formation, 'species_counts': counts}]
            report = {'kind': 'sic-vacancy-source-check-v1', 'checks': {key: True for key in ['finite_records', 'relaxed_pressure', 'relaxed_forces', 'atom_counts', 'species_counts', 'size_convergence', 'carbon_table_agreement', 'silicon_table_agreement']},
                      'source': 'synthetic arithmetic fixture', 'scope': 'export test', 'potential_sha256': '1'*64,
                      'elemental_chemical_potentials_eV_per_atom': {'Si': -4, 'C': -6},
                      'perfect_cells': {'1': {'energy_eV': -80}}, 'minima': minima}
            (run / 'verification.json').write_text(json.dumps(report))
            result = export(run, run / 'export.json')
            self.assertEqual([r['formationTerms']['chemicalPotentialEV'] for r in result['structures']], [-11, -9])
            self.assertEqual([r['formationEnergyEV'] for r in result['structures']], [4, 3])
            del report['checks']['relaxed_forces']
            (run / 'verification.json').write_text(json.dumps(report))
            with self.assertRaisesRegex(ValueError, 'complete vacancy verification'):
                export(run, run / 'missing-check.json')
            report['checks']['relaxed_forces'] = True
            report['minima']['2'][0]['formation_energy_eV'] = 4.1
            (run / 'verification.json').write_text(json.dumps(report))
            with self.assertRaisesRegex(ValueError, 'raw energy terms'):
                export(run, run / 'invalid.json')

    def test_actual_positions_and_nonzero_bounds(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'cell.data'
            path.write_text('2 atoms\n-1 9 xlo xhi\n0 10 ylo yhi\n2 12 zlo zhi\n\nAtoms # atomic\n\n2 2 3.125 4 5 0 0 0\n1 1 1 2 3 0 0 0\n\nVelocities\n\n1 0 0 0\n')
            result = read_structure(path, [1, 1])
            self.assertEqual(result['boundsA'], [[-1, 9], [0, 10], [2, 12]])
            self.assertEqual(result['species'], [1, 2])
            self.assertEqual(result['positionsA'], [[1, 2, 3], [3.125, 4, 5]])
            with self.assertRaises(ValueError):
                read_structure(path, [2, 1])
            original = path.read_text()
            path.write_text(original.replace('2 2 3.125', '1 2 3.125'))
            with self.assertRaises(ValueError):
                read_structure(path, [1, 1])
            path.write_text(original.replace('3.125', 'nan'))
            with self.assertRaises(ValueError):
                read_structure(path, [1, 1])


if __name__ == '__main__':
    unittest.main()

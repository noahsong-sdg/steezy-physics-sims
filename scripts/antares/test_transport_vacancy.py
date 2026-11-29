"""Check the actual removed species, retained identity, and concentration convention."""

import copy
import unittest

import numpy as np
from lammps import lammps

from sic_transport import remove_carbon_vacancy
from analyze_transport import expected_atom_count


class CarbonVacancyTest(unittest.TestCase):
    def test_actual_species_and_midpath_site(self):
        engine = lammps(cmdargs=['-screen', 'none', '-log', 'none'])
        try:
            engine.commands_string('''units metal
atom_style atomic
boundary p p p
lattice diamond 4.36
region box block 0 2 0 2 0 12
create_box 2 box
create_atoms 1 box basis 5 2 basis 6 2 basis 7 2 basis 8 2
mass 1 28.0855
mass 2 12.011
''')
            commands = []

            def execute(command):
                commands.append(command)
                engine.commands_string(command)

            vacancy = remove_carbon_vacancy(engine, execute)
            self.assertEqual(vacancy['original_lattice_sites'], 384)
            self.assertEqual(vacancy['fraction_of_original_sites'], 1 / 384)
            self.assertEqual(int(engine.get_natoms()), 383)
            species = engine.numpy.extract_atom('type')[:383]
            self.assertEqual(int(np.count_nonzero(species == 1)), 192)
            self.assertEqual(int(np.count_nonzero(species == 2)), 191)
            ids = engine.numpy.extract_atom('id')[:383]
            self.assertEqual(sorted(ids.tolist()), list(range(1, 384)))
            positions = engine.numpy.extract_atom('x')[:383]
            self.assertFalse(np.any(np.linalg.norm(positions - vacancy['initial_position_A'], axis=1) < 1e-10))
            z = vacancy['initial_position_A'][2]
            self.assertLess(52.32 / 12, z)
            self.assertLess(z, 52.32 / 2)
            self.assertIn('compress yes', commands[0])
            engine.command('velocity all create 1500 829173 mom yes rot no dist gaussian')
        finally:
            engine.close()

    def test_perfect_legacy_and_explicit_vacancy_counts(self):
        perfect = {'transverse': 3, 'length': 12}
        self.assertEqual(expected_atom_count(perfect), 864)
        vacancy = {'species': 'C', 'count': 1, 'original_lattice_sites': 864,
                   'fraction_of_original_sites': 1 / 864, 'removed_atom_id': 12}
        self.assertEqual(expected_atom_count(perfect | {'vacancy': vacancy}), 863)
        for field, value in [('species', 'Si'), ('count', 2), ('original_lattice_sites', 863),
                             ('fraction_of_original_sites', 1 / 863), ('removed_atom_id', 865)]:
            changed = copy.deepcopy(vacancy)
            changed[field] = value
            with self.assertRaises(ValueError):
                expected_atom_count(perfect | {'vacancy': changed})


if __name__ == '__main__':
    unittest.main()

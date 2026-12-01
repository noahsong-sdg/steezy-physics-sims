"""Check the chemical-potential reference independently of an MD structure."""

import unittest
import tempfile
from pathlib import Path

from lammps import lammps
import numpy as np

from check_sic_vacancies import bulk_input, formation_energy, relaxation_input
from sic_pilot import POTENTIAL_HASH
import hashlib


class VacancyReferenceTest(unittest.TestCase):
    def test_vacancy_relaxation_meets_force_limit_after_energy_stopping_is_removed(self):
        potential = Path(__file__).resolve().parents[2] / 'scientific/antares/sources/SiC_Erhart-Albe.tersoff'
        self.assertEqual(hashlib.sha256(potential.read_bytes()).hexdigest(), POTENTIAL_HASH)
        engine = lammps(cmdargs=['-screen', 'none', '-log', 'none'])
        try:
            with tempfile.TemporaryDirectory() as directory:
                folder = Path(directory)
                engine.commands_string(bulk_input('SiC', 3))
                engine.commands_string(f'pair_style tersoff\npair_coeff * * "{potential}" Si C')
                engine.commands_string(relaxation_input(folder, 'perfect'))
                types = engine.numpy.extract_atom('type')[:216]
                ids = engine.numpy.extract_atom('id')[:216]
                atom = int(ids[np.flatnonzero(types == 2)[0]])
                engine.commands_string(f'group vacancy id {atom}\ndelete_atoms group vacancy compress yes')
                engine.commands_string(relaxation_input(folder, 'vacancy'))
                self.assertEqual(engine.get_natoms(), 215)
                forces = engine.numpy.extract_atom('f')[:215]
                self.assertLess(float(np.linalg.norm(forces, axis=1).max()), 1e-5)
                self.assertLess(abs(engine.get_thermo('press')), 1)
        finally:
            engine.close()

    def test_lammps_accepts_each_bulk_lattice_with_the_expected_species(self):
        engine = lammps(cmdargs=['-screen', 'none', '-log', 'none'])
        try:
            for composition, counts in [('Si', [64, 0]), ('C', [0, 64]), ('SiC', [32, 32])]:
                engine.commands_string(bulk_input(composition, 2))
                self.assertEqual(engine.get_natoms(), 64)
                types = engine.numpy.extract_atom('type')[:64]
                self.assertEqual([int((types == kind).sum()) for kind in [1, 2]], counts)
        finally:
            engine.close()

    def test_species_sign_and_formula_unit_reference(self):
        # A bulk pair has energy -12 eV. Effective Si and C references are -5 and -7 eV.
        self.assertEqual(formation_energy(-1190, -1200, 200, 1, -4, -6), 5)
        self.assertEqual(formation_energy(-1191, -1200, 200, 2, -4, -6), 2)

    def test_matched_bulk_subtraction_does_not_accumulate_rounding_error(self):
        for atoms in [200, 2000, 20000]:
            perfect = atoms * -6.0001
            self.assertAlmostEqual(formation_energy(perfect + 9, perfect, atoms, 2, -4, -6), 1.9999)


if __name__ == '__main__':
    unittest.main()

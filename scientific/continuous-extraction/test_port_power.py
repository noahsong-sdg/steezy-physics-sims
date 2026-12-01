import csv
import tempfile
import unittest
from pathlib import Path
from port_power import SOURCE, account, load


class PortTests(unittest.TestCase):
    def test_mechanical_power_cannot_be_spent_twice(self):
        result = account(dict(supply_w=1., slip_w=2., partial_input_w=103., birth_w=4.))
        self.assertTrue(result['naive_terminal_pass'])
        self.assertFalse(result['generous_not_excluded'])
        self.assertEqual(result['residual_w'], 1.)

    def test_negative_births_are_not_an_energy_success(self):
        result = account(dict(supply_w=1., slip_w=2., partial_input_w=103., birth_w=-1.))
        self.assertFalse(result['production_only_possible'])
        self.assertFalse(result['naive_terminal_pass'])

    def test_replay_and_persisted_controls(self):
        self.assertEqual(len(load(SOURCE)), 4860)
        with SOURCE.open() as stream:
            lines = list(csv.reader(stream))
        bad = [row.copy() for row in lines]
        bad[1][lines[0].index('birth_w')] = 'nan'
        variants = [lines[:-1], lines+[lines[1]], [['old_schema']]+lines[1:], bad]
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'control.csv'
            for variant in variants:
                with path.open('w') as stream:
                    csv.writer(stream).writerows(variant)
                with self.assertRaises(ValueError):
                    load(path)


if __name__ == '__main__':
    unittest.main()

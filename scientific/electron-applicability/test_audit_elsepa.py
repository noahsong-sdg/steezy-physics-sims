"""Test native output identities and comparison boundaries."""
from pathlib import Path
import tempfile
import unittest
from audit_elsepa import compare, read_dcs, total_check


class ElsepaAuditTests(unittest.TestCase):
    def fixture(self):
        return ('# Projectile: electron\n# Kinetic energy = 1.00000E+01 eV\n'
                '# Element: Li,  Z =   3, atomic weight = 6.94\n'+''.join(
                    f'# {label} cross section = 1.0E-16 cm**2 = {value} a0**2\n'
                    for label,value in [('Total elastic',10),('1st transport',3),
                                        ('2nd transport',4),('Absorption',2),('Grand total',12)]))

    def parse(self, text):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'dcs.dat'
            path.write_text(text)
            return read_dcs(path,10,3)

    def test_native_identity(self):
        self.assertEqual(self.parse(self.fixture()),[10,3,4,2,12])

    def test_stale_target_energy_and_projectile(self):
        for old,new in [('1.00000E+01','2.00000E+01'),('Z =   3','Z =   4'),('electron','positron')]:
            with self.subTest(old=old), self.assertRaises(ValueError):
                self.parse(self.fixture().replace(old,new))

    def test_missing_duplicate_and_unphysical_channels(self):
        for text in [self.fixture().replace('Grand total','Other total'),
                     self.fixture()+self.fixture().splitlines()[-1],
                     self.fixture().replace('= 3 a0','= 30 a0')]:
            with self.subTest(text=text), self.assertRaises(ValueError):
                self.parse(text)

    def test_total_screen_preserves_failure(self):
        self.assertTrue(total_check([10,3,4,2,12])['printedPrecisionPass'])
        self.assertFalse(total_check([8.83729,1.97839,1.81395,3.34291,12.1807])['printedPrecisionPass'])

    def test_stale_absorption_model(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'dcs.dat'
            path.write_text(self.fixture()+'# LDA-I absorption potential\n')
            self.assertEqual(read_dcs(path,10,3,1),[10,3,4,2,12])
            with self.assertRaises(ValueError):
                read_dcs(path,10,3,2)

    def test_channel_comparison(self):
        rows = compare([10,3,4,2],[10,3.01,4,2,12])
        self.assertEqual([r['reproductionPass'] for r in rows],[True,False,True,True])
        self.assertTrue(compare([10,3,4,0],[10,3,4,.000014,10])[3]['reproductionPass'])
        with self.assertRaises(ValueError):
            compare([10,3,4,float('nan')],[10,3,4,2,12])


if __name__ == '__main__':
    unittest.main()

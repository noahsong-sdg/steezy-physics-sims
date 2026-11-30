"""Test decimal rounding, source matching, and residual decomposition."""
from decimal import Decimal
from pathlib import Path
import tempfile
import unittest
from audit_elsepa_totals import explain, identity, radius


class NativeTotalTests(unittest.TestCase):
    def test_display_rounding(self):
        self.assertEqual(radius(Decimal('1.00000E-15')),Decimal('5E-21'))
        self.assertTrue(identity([Decimal('1.00000')],[Decimal('0.700000'),Decimal('0.300001')])['roundingPass'])
        self.assertFalse(identity([Decimal('1.00000')],[Decimal('0.700000'),Decimal('0.310000')])['roundingPass'])

    def fixture(self):
        log = ('E (eV)=  1.0000000E+01\n'
               '  Total elastic cross section = 2.000000E-15 cm**2\n'
               '               From DCS table = 1.999000E-15  (Rel. dif. = 5.00E-04)\n'
               '    Grand total cross section = 3.000000E-15 cm**2\n'
               '     Absorption cross section = 1.000000E-15 cm**2\n')
        header = ('# Projectile: electron\n# Kinetic energy = 1.00000E+01 eV\n'
                  '# Element: Li,  Z =   3, atomic weight = 6.94\n# LDA-I absorption potential\n'+''.join(
                      f'# {label} cross section = {cm} cm**2 = {bohr} a0**2\n'
                      for label,cm,bohr in [('Total elastic','1.99900E-15',1.999),
                      ('1st transport','1.00000E-15',1),('2nd transport','1.00000E-15',1),
                      ('Absorption','1.00000E-15',1),('Grand total','3.00000E-15',3)]))
        return log,header

    def check(self, log, header):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'dcs.dat'
            path.write_text(header)
            return explain(log,path,10,1)

    def test_explanation_keeps_original_failure(self):
        result = self.check(*self.fixture())
        self.assertTrue(result['allArithmeticChecksPass'])
        self.assertFalse(result['originalTotalScreen']['printedPrecisionPass'])

    def test_changed_absorption_and_table(self):
        log,header = self.fixture()
        self.assertFalse(self.check(log.replace('1.000000E-15','1.100000E-15'),header)['allArithmeticChecksPass'])
        self.assertFalse(self.check(log.replace('1.999000E-15','1.900000E-15'),header)['allArithmeticChecksPass'])

    def test_stale_missing_and_duplicate_energy(self):
        log,header = self.fixture()
        for changed in [log.replace('1.0000000E+01','2.0000000E+01'),log+log,log.replace('Grand total','Other total')]:
            with self.subTest(log=changed),self.assertRaises(ValueError):
                self.check(changed,header)


if __name__ == '__main__':
    unittest.main()

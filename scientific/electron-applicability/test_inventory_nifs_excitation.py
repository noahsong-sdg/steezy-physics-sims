"""Synthetic source-format controls for NIFS numerical records."""
import unittest
from inventory_nifs_excitation import records

FIXTURE = '''Data Number 1
<br><ul>Record No=123<br>
Li{2s --> 2p}<br>
Synthetic author<br>
Synthetic citation<br>
NDP = 2<br>
<table>X = Electron energy (eV)
Y = Cross section (cm<sup>2</sup>)
<tr><td align="right">2.0</td><td align="right">1e-16</td><td align="right">0</td><td align="right">0</td></tr>
<tr><td align="right">3.0</td><td align="right">2e-16</td><td align="right">1e-18</td><td align="right">1e-18</td></tr>
</table>'''


class NifsInventoryControls(unittest.TestCase):
    def test_synthetic_inventory(self):
        meta, values = records(FIXTURE)[0]
        self.assertEqual(meta['recordNo'], 123)
        self.assertEqual(meta['pointCount'], 2)
        self.assertEqual(meta['transition'], 'Li{2s --> 2p}')
        self.assertTrue(meta['strictlyIncreasing'])
        self.assertTrue(meta['hasNonzeroErrorColumns'])
        self.assertEqual(values[0], [2., 1e-16, 0., 0.])

    def test_stale_units_and_missing_rows(self):
        for text in [FIXTURE.replace('Electron energy (eV)', 'Electron energy (keV)'),
                FIXTURE.replace('NDP = 2', 'NDP = 3'), FIXTURE.replace('1e-16', '-1e-16'),
                FIXTURE.replace('1e-16', 'nan')]:
            with self.assertRaises(ValueError): records(text)

    def test_preserve_nonmonotone_and_reject_duplicates(self):
        meta, _ = records(FIXTURE.replace('>3.0<', '>1.0<'))[0]
        self.assertFalse(meta['strictlyIncreasing'])
        with self.assertRaises(ValueError): records(FIXTURE+FIXTURE)


if __name__ == '__main__':
    unittest.main()

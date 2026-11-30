"""Synthetic source-chain and output controls; no restricted table values."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from audit_ionization_overlap import compare, reference, verified_table


class IonizationOverlapTests(unittest.TestCase):
    def fixture(self, directory):
        raw = directory / 'total_ionization.html'
        raw.write_text('<H1>Li I</H1> cm<SUP>2</SUP> 2s <SUP>2</SUP>S ->  Continuum '
                       '2s_dS.tics_TICS 10.1103/PhysRevA.49.1066\n'
                       '<TR><TD ALIGN=RIGHT> 6<TD><TD><TD ALIGN=RIGHT> 1e-16\n'
                       '<TR><TD ALIGN=RIGHT> 15<TD><TD><TD ALIGN=RIGHT> 2e-16\n')
        (directory / 'inventory.json').write_text(json.dumps({'records': [{
            'channel': 'total_ionization', 'sha256': hashlib.sha256(raw.read_bytes()).hexdigest(),
            'points': 2, 'range_ev': [6, 15]}]}))
        csv = directory / 'total_ionization.csv'
        csv.write_text(f'energy_ev,cross_section_m2\n6,{1e-16 * 1e-4!r}\n15,{2e-16 * 1e-4!r}\n')
        return csv, raw

    def test_source_conversion_and_stale_persisted_csv(self):
        with tempfile.TemporaryDirectory() as name:
            directory = Path(name)
            csv, _ = self.fixture(directory)
            self.assertEqual(verified_table(directory), [(6, 1e-16 * 1e-4), (15, 2e-16 * 1e-4)])
            csv.write_text('energy_ev,cross_section_m2\n6,2e-20\n15,2e-20\n')
            with self.assertRaisesRegex(ValueError, 'differs'):
                verified_table(directory)

    def test_changed_raw_response_is_rejected(self):
        with tempfile.TemporaryDirectory() as name:
            directory = Path(name)
            _, raw = self.fixture(directory)
            raw.write_text(raw.read_text() + 'changed')
            with self.assertRaisesRegex(ValueError, 'identity'):
                verified_table(directory)

    def test_exact_nodes_and_no_inner_shell(self):
        table = [(6, 1e-20), (15, 2e-20)]
        text = 'energy_ev,sigma_2s_m2,sigma_1s_m2\n' + ''.join(
            f'{energy},{reference(energy)},0\n' for energy, _ in table)
        rows = compare(table, text)
        self.assertEqual([row['below_paper_10ev_caveat'] for row in rows], [True, False])
        for invalid in (text.replace('6,', '6.1,', 1), text.replace(',0\n', ',1e-30\n', 1)):
            with self.assertRaises(ValueError):
                compare(table, invalid)

    def test_stale_fit_output_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'independently'):
            compare([(6, 1e-20)], 'energy_ev,sigma_2s_m2,sigma_1s_m2\n6,1e-20,0\n')


if __name__ == '__main__':
    unittest.main()

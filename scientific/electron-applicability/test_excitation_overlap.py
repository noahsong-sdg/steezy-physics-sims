"""Source identity and persisted-value controls for excitation overlap."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from audit_excitation_overlap import verified_ccc


class ExcitationSourceControls(unittest.TestCase):
    def fixture(self, root):
        text = '<H1>Li I</H1>cm<SUP>2</SUP>2s_dS.2p_dP 10.1103/PhysRevA.49.1066\n'
        text += '<TR><TD ALIGN=RIGHT> 2<TD><TD><TD ALIGN=RIGHT> 1e-16\n'
        text += '<TR><TD ALIGN=RIGHT> 3<TD><TD><TD ALIGN=RIGHT> 2e-16\n'
        (root/'2p.html').write_text(text)
        (root/'2p.csv').write_text(f'energy_ev,cross_section_m2\n2,{1e-16*1e-4!r}\n3,{2e-16*1e-4!r}\n')
        (root/'inventory.json').write_text(json.dumps(dict(records=[dict(channel='2p', sha256=hashlib.sha256(text.encode()).hexdigest(), points=2, range_ev=[2., 3.])])))

    def test_exact_source_conversion(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); self.fixture(root)
            values = verified_ccc(root, '2p')
            self.assertEqual(values.shape, (2, 2))
            self.assertEqual(values[0, 1], 1e-16*1e-4)

    def test_changed_raw_and_stale_csv(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); self.fixture(root)
            (root/'2p.html').write_text('stale source')
            with self.assertRaisesRegex(ValueError, 'Changed raw'): verified_ccc(root, '2p')
            self.fixture(root)
            (root/'2p.csv').write_text('energy_ev,cross_section_m2\n2,1\n3,2\n')
            with self.assertRaisesRegex(ValueError, 'Stale parsed'): verified_ccc(root, '2p')


if __name__ == '__main__':
    unittest.main()

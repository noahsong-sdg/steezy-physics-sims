"""Regression checks for the source and transported-photon heating definition."""
import json
from pathlib import Path
import tempfile
import subprocess
import unittest
import xml.etree.ElementTree as ET
from beam_target import model
from convergence import verify_snapshot


class BeamTargetTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.workspace = tempfile.TemporaryDirectory()
        cls.snapshot = Path(cls.workspace.name)/'source.json'
        root = Path(__file__).resolve().parents[2]
        subprocess.run([str(root/'node_modules/.bin/tsx'),
                        str(root/'scripts/salamander/export-source.ts'), str(cls.snapshot)], check=True, cwd=root)

    @classmethod
    def tearDownClass(cls):
        cls.workspace.cleanup()

    def test_export(self):
        snapshot = self.snapshot
        s = json.loads(snapshot.read_text())
        self.assertAlmostEqual(sum(b['probability'] for b in s['bins']), s['result']['fusionProbability'], places=18)
        power = sum(b['probability']*b['energyEV'] for b in s['bins'])*s['beam']['beamCurrentA']
        self.assertAlmostEqual(power, s['result']['neutronPowerW'], places=11)
        self.assertEqual(s['bins'][0]['z0M'], 0)
        self.assertEqual(s['bins'][-1]['z1M'], s['target']['filmThicknessM'])
        with tempfile.TemporaryDirectory() as tmp:
            for backing in ['copper', 'stainless316']:
                directory = Path(tmp)/backing
                model(snapshot, directory, backing, 1000, 101)
                settings = ET.parse(directory/'settings.xml').getroot()
                self.assertEqual(settings.findtext('photon_transport'), 'true')
                self.assertEqual(settings.findtext('electron_treatment'), 'led')
                sources = settings.findall('source')
                self.assertEqual(len(sources), len(s['bins']))
                self.assertAlmostEqual(sum(float(x.get('strength')) for x in sources), 1)
                tallies = ET.parse(directory/'tallies.xml').getroot().findall('tally')
                for tally in tallies:
                    self.assertEqual(tally.findtext('scores'), 'heating')
                    self.assertEqual(tally.findtext('estimator'), 'collision')
                text = (directory/'transport.i').read_text()
                self.assertIn('scaling = 100', text)
                self.assertIn('tri_subdomain_id = 1', text)
                self.assertIn("subdomain_swaps = '0 1 1 1; 0 2 1 2'", text)
                self.assertNotIn('heating_local', text)
                density = ET.parse(directory/'materials.xml').getroot().find('material/density')
                self.assertEqual(density.get('units'), 'atom/b-cm')
                self.assertAlmostEqual(float(density.get('value')), 2e-3)
                if backing == 'stainless316':
                    names = [x.get('name') for x in ET.parse(directory/'materials.xml').getroot().findall('material/nuclide')]
                    self.assertIn('C0', names)
                    self.assertNotIn('C12', names)

    def test_stale_source_cannot_resume(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            s = json.loads(self.snapshot.read_text())
            (directory/'source.json').write_text(json.dumps(s))
            verify_snapshot(directory, self.snapshot)
            s['beam']['beamEnergyKeV'] = 90
            (directory/'source.json').write_text(json.dumps(s))
            with self.assertRaisesRegex(ValueError, 'Stale source snapshot'):
                verify_snapshot(directory, self.snapshot)


if __name__ == '__main__':
    unittest.main()

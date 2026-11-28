"""Analytical controls and native input checks for radiation accounting."""
import json
from pathlib import Path
import tempfile
import unittest
from types import SimpleNamespace
import numpy as np
from radiation_accounting import evolve, prepare, summarize, DEFAULT_CHAIN, EV_J
from decay_photons import emission, prepare as prepare_photons
import openmc.stats
import xml.etree.ElementTree as ET


class AccountingTest(unittest.TestCase):
    def test_decay_spectra_keep_emission_and_local_energy_separate(self):
        nuclide = SimpleNamespace(name='A',half_life=np.log(2),decay_energy=10,sources={
            'photon':openmc.stats.Discrete([2,4],[.25,.75]),
            'electron':openmc.stats.Discrete([99],[2])})
        spectra, charged = emission({'A':10},SimpleNamespace(nuclides=[nuclide]))
        self.assertEqual(spectra[0][1],10)
        self.assertAlmostEqual(spectra[0][0].mean(),3.5)
        self.assertAlmostEqual(charged/EV_J,65)
        with self.assertRaisesRegex(ValueError,'nonnegative'):
            emission({'A':-1},SimpleNamespace(nuclides=[nuclide]))

    def test_decay_and_beam_shutoff(self):
        parent = SimpleNamespace(name='A',half_life=2,decay_energy=3,
                                 decay_modes=[SimpleNamespace(target='B',branching_ratio=1)])
        daughter = SimpleNamespace(name='B',half_life=None,decay_energy=0,decay_modes=[])
        chain = SimpleNamespace(nuclides=[parent,daughter])
        decay = np.log(2)/2
        rows = evolve({'A':100},{'A':7},chain,[0,2,10,15])
        at10 = 100*np.exp(-10*decay)+7/decay*(1-np.exp(-10*decay))
        self.assertAlmostEqual(rows[1]['activityBq']['A'],decay*(50+7/decay*.5))
        self.assertAlmostEqual(rows[-1]['activityBq']['A'],decay*at10*np.exp(-5*decay))
        self.assertAlmostEqual(rows[-1]['emittedRecoverableW']/EV_J,3*rows[-1]['activityBq']['A'])
        # Crossing shutdown without an explicit 10 s sample gives the same result.
        self.assertAlmostEqual(evolve({'A':100},{'A':7},chain,[15])[-1]['activityBq']['A'],rows[-1]['activityBq']['A'])
        with self.assertRaisesRegex(ValueError,'increase'):
            evolve({'A':100},{},chain,[2,1])
        with self.assertRaisesRegex(ValueError,'Missing decay data'):
            evolve({'old-unknown':1},{},chain,[1])
        with self.assertRaisesRegex(ValueError,'finite and nonnegative'):
            evolve({'A':-1},{},chain,[1])

    def test_native_export_keeps_coverage_gaps_explicit(self):
        source = Path('/Users/noahs/Developer/fusion-framework-benchmark/film-thermal-source.json')
        with tempfile.TemporaryDirectory() as tmp:
            for backing in ['copper','stainless316']:
                directory = Path(tmp)/backing
                meta = prepare(source,directory,backing,100,101,DEFAULT_CHAIN)
                saved = json.loads((directory/'accounting-input.json').read_text())
                self.assertEqual(saved,meta)
                self.assertFalse(meta['qualified'])
                self.assertEqual(sorted(meta['outwardSigns']),[-1,1,1])
                self.assertTrue(any(c['omittedReactions'] for c in meta['coverage']))
                self.assertIn('escaped_energy',(directory/'tallies.xml').read_text())
                if backing == 'copper':
                    # A diagnostic inventory fixture tests physical source rate
                    # independently of the unit-normalized transport weights.
                    meta['activation']=[{'cell':200,'diagnostic':[{'timeS':15,'atoms':{'Cu64':1e6}}]},
                                        {'cell':100,'diagnostic':[{'timeS':15,'atoms':{'H3':1e19}}]}]
                    (directory/'accounting-results.json').write_text(json.dumps(meta))
                    photon_dir=Path(tmp)/'photons'
                    photons=prepare_photons(directory,photon_dir,15,100,101)
                    strengths=[float(s.get('strength')) for s in ET.parse(photon_dir/'settings.xml').getroot().findall('source')]
                    self.assertAlmostEqual(sum(strengths),1)
                    self.assertNotAlmostEqual(photons['photonRateS'],1)
                    self.assertAlmostEqual(photons['localChargedEmissionW'][1],1.625299800340786e-5)
                    self.assertFalse(photons['qualified'])
                (directory/'settings.xml').write_text('stale settings')
                with self.assertRaisesRegex(ValueError,'Stale native accounting inputs'):
                    summarize(directory)
                if backing == 'stainless316':
                    self.assertTrue(any('C0' in c['missingNuclides'] for c in meta['coverage']))


if __name__ == '__main__':
    unittest.main()

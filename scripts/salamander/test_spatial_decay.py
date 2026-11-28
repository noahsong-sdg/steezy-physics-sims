"""Controls for source projection and evaluated decay-energy precision."""
import unittest
import tempfile
import json
from pathlib import Path
import numpy as np
import openmc.deplete
import openmc.stats
from spatial_decay import source_inventory,native_energy,verify_dependencies
from radiation_accounting import sha
from decay_photons import emission


class SpatialDecayTest(unittest.TestCase):
    def test_nested_persisted_dependencies_cannot_hide_stale_rates(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);rates=root/'rates.json';rates.write_text('{}')
            bound=root/'bound.json';bound.write_text(json.dumps(dict(inputSHA256={'rates.json':sha(rates)})))
            history=dict(inputSHA256={str(bound):sha(bound)})
            verify_dependencies(history);rates.write_text('{"changed":true}')
            with self.assertRaisesRegex(ValueError,'Stale'):verify_dependencies(history)

    def test_native_continuum_and_lines_preserve_mean_and_weights(self):
        line=openmc.stats.Discrete([1,2],[1,1e-320])
        continuum=openmc.stats.Tabular([2,4],[1,1])
        safe,error=native_energy([(line,3),(continuum,1)])
        self.assertAlmostEqual(safe.integral(),1)
        self.assertAlmostEqual(safe.mean(),1.5)
        self.assertGreater(error,0)

    def test_native_spectrum_has_no_subnormal_xml_tokens(self):
        spectrum=openmc.stats.Discrete([1,2,3],[.25,.75,1e-320])
        safe,allowance=native_energy([(spectrum,10)])
        self.assertEqual(safe.x.tolist(),[1,2])
        self.assertAlmostEqual(safe.mean(),1.75)
        self.assertTrue(np.all(safe.p>=np.finfo(float).tiny))
        self.assertGreaterEqual(allowance,1e-320)

    def chain(self,photon_energy=1):
        chain=openmc.deplete.Chain();node=openmc.deplete.Nuclide('H3')
        node.half_life=np.log(2);node.decay_energy=1
        node.sources={'photon':openmc.stats.Discrete([photon_energy],[1])}
        chain.nuclide_dict['H3']=0;chain.nuclides.append(node)
        return chain

    def test_negative_projection_is_measured_and_limited(self):
        spectra,charged,correction=source_inventory({'H3':-1e-22},self.chain())
        self.assertEqual(spectra,[]);self.assertEqual(charged,0)
        self.assertEqual(correction['negativeAtoms'],1e-22)
        self.assertGreater(correction['negativeEmissionCorrectionW'],0)
        with self.assertRaisesRegex(ValueError,'allowance'):
            source_inventory({'H3':-1e-5},self.chain())
        with self.assertRaisesRegex(ValueError,'Nonfinite'):
            source_inventory({'H3':float('nan')},self.chain())

    def test_rounded_energy_is_reported_without_changing_photons(self):
        chain=self.chain(1+1.3e-7)
        with self.assertRaisesRegex(ValueError,'exceeds'):emission({'H3':1},chain)
        spectra,charged,correction=source_inventory({'H3':1},chain)
        self.assertEqual(spectra[0][0].mean(),1+1.3e-7)
        self.assertEqual(charged,0)
        self.assertGreater(correction['roundedDecayEnergyCorrectionW'],0)
        with self.assertRaisesRegex(ValueError,'exceeds'):
            source_inventory({'H3':1},self.chain(1.01))

    def test_negative_population_energy_limit_catches_fast_decay(self):
        chain=self.chain();chain['H3'].half_life=1e-30
        with self.assertRaisesRegex(ValueError,'allowance'):
            source_inventory({'H3':-1e-22},chain)


if __name__=='__main__':unittest.main()

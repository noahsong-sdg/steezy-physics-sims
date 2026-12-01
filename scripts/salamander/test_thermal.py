"""Check low-variance tally definitions and conservative thermal source mapping."""
import json
from pathlib import Path
import tempfile
import unittest
import xml.etree.ElementTree as ET
import numpy as np
from beam_target import model
from thermal import rebin, exact_steady, write_case, timeline
from thermal_study import verify_definition
from charged_thermal import write_case as charged_case
import test_beam_target as beam_tests


class ThermalTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        beam_tests.BeamTargetTest.setUpClass()
        cls.snapshot = beam_tests.BeamTargetTest.snapshot

    @classmethod
    def tearDownClass(cls):
        beam_tests.BeamTargetTest.tearDownClass()

    def test_low_variance_definition(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/'case'
            model(self.snapshot,p,'copper',1000,101,low_variance=True)
            xml = ET.parse(p/'tallies.xml').getroot()
            tally = next(t for t in xml.findall('tally') if t.get('name')=='neutron_depth_track')
            self.assertEqual(tally.findtext('estimator'),'tracklength')
            self.assertEqual(tally.findtext('scores'),'heating')
            filters = {f.get('id'):f for f in xml.findall('filter')}
            particles = [filters[k].findtext('bins') for k in tally.findtext('filters').split()
                         if filters[k].get('type')=='particle']
            self.assertEqual(particles,['neutron'])

    def test_heat_ledger_and_exact_two_layer_solution(self):
        s = json.loads(self.snapshot.read_text())
        self.assertAlmostEqual(sum(b['chargedHeatW'] for b in s['bins']),s['result']['targetLayerHeatW'],places=10)
        f,b = s['target']['filmThicknessM'],s['target']['backingThicknessM']
        edges = np.array([0,f/2,f,f+b/2,f+b])
        filmW,interfaceW = 10,990
        result = exact_steady(edges,np.array([5,5,0,0]),interfaceW,0,s)
        c,a = s['target'],s['beam']['beamAreaM2']
        exact = (filmW+interfaceW)/a*(1/c['backHeatTransferWM2K']+b/c['backingConductivityWMK'])
        exact += filmW/a*f/(2*c['filmConductivityWMK'])
        self.assertAlmostEqual(result[0],exact,places=12)
        np.testing.assert_allclose(rebin([0,1,2],[2,4],[0,.5,1.5,2]),[1,3,2])
        with tempfile.TemporaryDirectory() as tmp:
            d=dict(neutronW=[0]*16,otherW=[0]*16,residualFilmUpperW=0)
            p=Path(tmp)/'thermal'
            case=write_case(p,s,d,8)
            self.assertAlmostEqual(sum(case['cellPowerW'])+case['interfaceW'],s['result']['assemblyHeatIfTransmittedBeamStoppedW'],places=9)
            self.assertIn('construct_side_list_from_node_list = true',(p/'thermal.i').read_text())
            width=case['edgesM'][9]-case['edgesM'][8]
            self.assertAlmostEqual(width,b/8**2,places=15)
        np.testing.assert_allclose(timeline(16),timeline(32)[::2])

    def test_stale_thermal_case_and_unsupported_contact(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)
            old=dict(source='frozen',nuclear=dict(neutronW=[1.0]))
            (p/'definition.json').write_text(json.dumps(old))
            verify_definition(p,old)
            with self.assertRaisesRegex(ValueError,'Stale thermal definition'):
                verify_definition(p,dict(source='frozen',nuclear=dict(neutronW=[2.0])))
            s=json.loads(self.snapshot.read_text())
            s['target']['contactResistanceM2KPerW']=.01
            with self.assertRaisesRegex(ValueError,'perfect contact'):
                write_case(p/'invalid',s,{},8)

    def test_charged_comparison_preserves_full_source_after_shutdown(self):
        source=json.loads(self.snapshot.read_text());before=json.dumps(source)
        with tempfile.TemporaryDirectory() as tmp:
            directory=Path(tmp)/'comparison';record=charged_case(directory,source,1e-5,8,16)
            self.assertEqual(record['cellPowerW'],[1e-5]*16)
            self.assertEqual(record['interfaceW'],0)
            self.assertEqual(record['frontW'],0)
            text=(directory/'thermal.i').read_text()
            self.assertIn("expression = '1'",text)
            self.assertNotIn("expression = 'if(t<=10,1,0)'",text)
            self.assertIn('scheme = implicit-euler',text)
            self.assertEqual(json.dumps(source),before)


if __name__ == '__main__':
    unittest.main()

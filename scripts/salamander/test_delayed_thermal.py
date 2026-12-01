from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest
from delayed_thermal import write_case, run
from radiation_accounting import sha
import test_beam_target as beam_tests


class DelayedThermalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        beam_tests.BeamTargetTest.setUpClass()
        cls.source=json.loads(beam_tests.BeamTargetTest.snapshot.read_text())

    @classmethod
    def tearDownClass(cls):beam_tests.BeamTargetTest.tearDownClass()

    def delayed(self):
        film=self.source['target']['filmThicknessM'];end=film+self.source['target']['backingThicknessM']
        return dict(regions=[dict(z0M=0,z1M=film,chargedEmissionW=1e-5),dict(z0M=film,z1M=end,chargedEmissionW=2e-6)],
                    depthPhotonW=[1e-8,2e-8],depthPhotonEdgesM=[0,film,end],depositedPhotonW=3e-8)

    def test_distinct_inventory_and_photon_meshes_are_remapped_independently(self):
        data=self.delayed();data['depthPhotonEdgesM']=[0,data['regions'][-1]['z1M']];data['depthPhotonW']=[3e-8]
        with tempfile.TemporaryDirectory() as tmp:
            r=write_case(Path(tmp)/'case',self.source,data,16)
            self.assertAlmostEqual(sum(r['cellPowerW']),1.203e-5,places=15)

    def test_delayed_only_power_is_conserved_and_held_after_shutdown(self):
        before=deepcopy(self.source)
        with tempfile.TemporaryDirectory() as tmp:
            directory=Path(tmp)/'case';r=write_case(directory,self.source,self.delayed(),8)
            self.assertAlmostEqual(sum(r['cellPowerW']),1.203e-5,places=15)
            self.assertEqual(r['interfaceW'],0);self.assertEqual(r['frontW'],0)
            self.assertIn("expression = '1'",(directory/'thermal.i').read_text())
            self.assertEqual(self.source,before)

    def test_reject_mismatched_geometry_or_photon_integral(self):
        for field in ['geometry','integral']:
            data=self.delayed()
            if field=='geometry':data['regions'][-1]['z1M']*=2
            else:data['depositedPhotonW']=0
            with tempfile.TemporaryDirectory() as tmp:
                with self.assertRaises(ValueError):write_case(Path(tmp)/'case',self.source,data,8)

    def test_persisted_delayed_source_rejects_changed_dependency(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);source=root/'source.json';source.write_text(json.dumps(self.source))
            record=self.delayed();record['inputSHA256']={str(source):sha(source)}
            delayed=root/'delayed.json';delayed.write_text(json.dumps(record))
            source.write_text('{}')
            with self.assertRaisesRegex(ValueError,'Stale inventory dependency'):
                run(delayed,source,root/'case',8)
            from delayed_transient import run as transient
            with self.assertRaisesRegex(ValueError,'Stale inventory dependency'):
                transient(source,[delayed],root/'transient',8,16)


if __name__=='__main__':unittest.main()

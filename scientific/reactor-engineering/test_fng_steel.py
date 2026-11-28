import tempfile
import unittest
from pathlib import Path
import numpy as np
from fng_steel import build, source_bank, steel_material, detector_depths
import openmc


REPORT=Path(__file__).resolve().parents[2]/'output/physics-validation-next/fng-ss-report.txt'


@unittest.skipUnless(REPORT.exists(),'Requires the official INDC(NDS)-315 report')
class FNGTests(unittest.TestCase):
    def test_source_is_correlated_normalized_and_reproducible(self):
        one=source_bank(REPORT.read_text(),1000,101)
        two=source_bank(REPORT.read_text(),1000,101)
        self.assertEqual([p.E for p in one],[p.E for p in two])
        self.assertTrue(all(p.wgt==1 for p in one))
        np.testing.assert_allclose([np.linalg.norm(p.u) for p in one],1,atol=1e-14)
        self.assertGreater(np.corrcoef([p.u[1] for p in one],[p.E for p in one])[0,1],.9)

    def test_alloy_and_measurement_depths_match_report(self):
        steel=steel_material();self.assertEqual(steel.density,7.954)
        names={n.name:n.percent for n in steel.nuclides}
        self.assertEqual(names['C0'],.04);self.assertEqual(names['B10'],.00028)
        self.assertEqual(detector_depths('Al27')[-1],55.90)
        self.assertEqual(detector_depths('Fe56')[-1],60.90)

    def test_focused_windows_require_threshold_mode_and_export_transverse_bins(self):
        with tempfile.TemporaryDirectory() as folder:
            output=Path(folder)/'model'
            with self.assertRaisesRegex(ValueError,'require variance reduction'):
                build(REPORT,output,25,101,bank_size=100,focused_windows=True)
            build(REPORT,output,25,101,bank_size=100,variance_reduction=True,focused_windows=True)
            from xml.etree import ElementTree
            settings=ElementTree.parse(output/'settings.xml')
            self.assertEqual(settings.find('.//mesh/dimension').text,'21 14 21')

    def test_virtual_detector_exclusion_does_not_mutate_block_boundary(self):
        with tempfile.TemporaryDirectory() as folder:
            output=Path(folder)/'model';build(REPORT,output,25,101,bank_size=100)
            model=openmc.Model.from_xml(output/'geometry.xml',output/'materials.xml',output/'settings.xml',output/'tallies.xml')
            cells=list(model.geometry.get_all_cells().values())
            for point in [(0,10.25,0),(.899,10.25,0),(1,10.25,0),(0,0.05,0),(0,0.25,0),(0,80,0)]:
                self.assertEqual(sum(point in c.region for c in cells),1,point)
            with self.assertRaises(FileExistsError):build(REPORT,output,25,101,bank_size=100)


if __name__=='__main__':unittest.main()

import json
from pathlib import Path
import tempfile
import unittest
import numpy as np
import openmc
from official_fng import sha
from steel_cadis_transport import prepare, sampling_controls


class TransportControlsTests(unittest.TestCase):
    def test_explicit_counter_preserves_weight_bounds_and_physical_source(self):
        from lxml import etree
        for limit in [12,24,36]:
            mesh=openmc.RegularMesh();mesh.lower_left=(0,0,0);mesh.upper_right=(1,1,1);mesh.dimension=(1,1,1)
            window=openmc.WeightWindows(mesh,[.1],upper_bound_ratio=5,energy_bounds=[0,20e6])
            settings=openmc.Settings();settings.source=openmc.IndependentSource(angle=openmc.stats.Monodirectional((0,1,0)))
            before=etree.tostring(settings.source[0].to_xml_element())
            sampling_controls(settings,[window],limit)
            self.assertEqual(settings.max_history_splits,limit)
            self.assertEqual(before,etree.tostring(settings.source[0].to_xml_element()))
            np.testing.assert_array_equal(window.lower_ww_bounds,[[[[.1]]]])
            np.testing.assert_array_equal(window.upper_ww_bounds,[[[[.5]]]])
        for invalid in [0,-1,True,2.5,float('inf')]:
            with self.assertRaisesRegex(ValueError,'positive integer'):
                sampling_controls(settings,[window],invalid)
            self.assertEqual(settings.max_history_splits,36)

    def test_controls_preserve_windows_and_source_through_xml(self):
        mesh = openmc.RegularMesh()
        mesh.lower_left, mesh.upper_right, mesh.dimension = (0,0,0), (1,1,2), (1,1,2)
        windows = openmc.WeightWindows(mesh, [.1, 1e-29], upper_bound_ratio=5,
                                     energy_bounds=[0,20e6])
        lower, upper = windows.lower_ww_bounds.copy(), windows.upper_ww_bounds.copy()
        settings = openmc.Settings()
        settings.source = openmc.IndependentSource(angle=openmc.stats.Monodirectional((0,1,0)))
        settings.weight_windows_file = 'old.h5'
        sampling_controls(settings, [windows])
        self.assertIsNone(settings.weight_windows_file)
        self.assertEqual(settings.max_history_splits, 12)
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)/'settings.xml'
            settings.export_to_xml(path)
            restored = openmc.Settings.from_xml(path)
        w = restored.weight_windows[0]
        self.assertEqual(restored.max_history_splits, 12)
        np.testing.assert_array_equal(w.lower_ww_bounds, lower)
        np.testing.assert_array_equal(w.upper_ww_bounds, upper)
        self.assertEqual((w.max_split, w.max_lower_bound_ratio, w.weight_cutoff), (2,10.,1e-38))
        self.assertIsInstance(restored.source[0].angle, openmc.stats.Monodirectional)

    def test_stale_persisted_benchmark_xml_is_rejected_before_output(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); source = root/'source'; source.mkdir()
            path = source/'geometry.xml'; path.write_text('old geometry')
            (source/'official-model.json').write_text(json.dumps(dict(inputSHA256={}, xmlSHA256={'geometry.xml':sha(path)})))
            path.write_text('changed geometry')
            with self.assertRaisesRegex(ValueError, 'Stale benchmark XML'):
                prepare(source, root/'importance', root/'output')
            self.assertFalse((root/'output').exists())


if __name__ == '__main__':
    unittest.main()

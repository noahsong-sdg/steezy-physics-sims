from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace
import openmc
import numpy as np
from steel_fast_importance import load_multigroup_model, detector_flux_target, run


class MultigroupImportTests(unittest.TestCase):
    def test_default_and_full_energy_targets_preserve_detector_cells(self):
        from official_fng import CELLS
        for lower in [1e6, 0.]:
            tally = detector_flux_target(lower)
            np.testing.assert_array_equal(tally.find_filter(openmc.CellFilter).bins, CELLS[1][8:])
            np.testing.assert_array_equal(tally.find_filter(openmc.EnergyFilter).bins, [[lower, 20e6]])
            self.assertEqual(tally.scores, ['flux'])
        np.testing.assert_array_equal(detector_flux_target().find_filter(openmc.EnergyFilter).bins, [[1e6, 20e6]])

    def test_invalid_energy_fails_before_loading_or_creating_output(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp)/'new'
            for value in [-1, 20e6, float('nan'), float('inf'), True, '0']:
                with self.subTest(value=value), patch('steel_fast_importance.load_multigroup_model') as load:
                    with self.assertRaisesRegex(ValueError, 'lower energy'):
                        run(Path(temp)/'missing', output, energy_min_ev=value)
                    load.assert_not_called()
                    self.assertFalse(output.exists())

    def test_persisted_macro_name_is_restored_if_reader_drops_it(self):
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/'model.xml'
            path.write_text('<model><materials><material id="77"><macroscopic name="steel_77"/></material></materials></model>')
            material=openmc.Material(material_id=77)
            model=SimpleNamespace(materials=[material])
            with patch.object(openmc.Model,'from_model_xml',return_value=model):
                restored=load_multigroup_model(path)
                self.assertEqual(restored.materials[0].to_xml_element().find('macroscopic').get('name'),'steel_77')
                self.assertEqual(load_multigroup_model(path).materials[0].to_xml_element().find('macroscopic').get('name'),'steel_77')
                material.remove_macroscopic('steel_77'); material.add_macroscopic('different')
                with self.assertRaisesRegex(ValueError,'differs from XML'):
                    load_multigroup_model(path)


if __name__=='__main__':unittest.main()

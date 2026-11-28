from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace
import openmc
from steel_fast_importance import load_multigroup_model


class MultigroupImportTests(unittest.TestCase):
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

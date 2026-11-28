import json
from pathlib import Path
import tempfile
import unittest
from official_fng import compare,sha,CELLS


class OfficialFNGTests(unittest.TestCase):
    def test_stale_measurements_and_exported_geometry_are_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);inputs=root/'data';inputs.write_text('original')
            geometry=root/'geometry.xml';geometry.write_text('original geometry')
            record=dict(inputSHA256={str(inputs):sha(inputs)},xmlSHA256={'geometry.xml':sha(geometry)})
            (root/'official-model.json').write_text(json.dumps(record))
            inputs.write_text('changed')
            with self.assertRaisesRegex(ValueError,'Stale official benchmark input'):compare(root,root)
            inputs.write_text('original');geometry.write_text('changed')
            with self.assertRaisesRegex(ValueError,'Stale official benchmark XML'):compare(root,root)

    def test_export_uses_available_natural_carbon_without_import_time_library(self):
        from unittest.mock import patch
        from xml.etree import ElementTree
        import openmc
        from official_fng import prepare
        archive=Path(__file__).resolve().parents[2]/'output/physics-validation-followup/official-fng-str/fng_str'
        if not archive.exists():self.skipTest('Requires the official FNG-STR archive')
        with tempfile.TemporaryDirectory() as folder,patch.dict(openmc.config,clear=True):
            output=Path(folder)/'case';prepare(archive,output,25,101)
            names={n.attrib['name'] for n in ElementTree.parse(output/'materials.xml').findall('.//nuclide')}
            self.assertIn('C0',names);self.assertNotIn('C12',names);self.assertNotIn('C13',names)

    def test_group_cell_mapping_has_one_shared_monitor(self):
        self.assertEqual(set(CELLS[1])&set(CELLS[2]),{602})
        self.assertEqual(len(CELLS[1]),13);self.assertEqual(len(CELLS[2]),11)


if __name__=='__main__':unittest.main()

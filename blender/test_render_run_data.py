import json
from pathlib import Path
import tempfile
import unittest
from render_run_data import read_run


class RenderRunDataTests(unittest.TestCase):
    def test_stale_heat_fields_require_regeneration(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'run.json'
            path.write_text(json.dumps(dict(schemaVersion='rendered-beam-run-v1',frames=[{},{}])))
            with self.assertRaisesRegex(ValueError,'backing mesh'): read_run(path)
            path.write_text(json.dumps(dict(schemaVersion='rendered-beam-run-v2',frames=[{},{}])))
            self.assertEqual(len(read_run(path)['frames']),2)


if __name__=='__main__': unittest.main()

import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile


def load(name):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).resolve().parents[1]/'scripts'/name)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module

gates=load('check-project-evidence.py');archives=load('archive-target-evidence.py')


class ProjectEvidenceTests(unittest.TestCase):
    def test_missing_stale_nonboolean_and_incomplete_records_do_not_pass(self):
        registry=dict(schemaVersion=1,gates=[dict(id='test',label='Test',evidence='result.json',field='passed',expected=True)])
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            self.assertEqual(gates.assess(registry,root)['gates'][0]['status'],'missing')
            for record,state in [({'passed':False},'failed'),({'passed':'true'},'invalid'),({'passed':True,'status':'running'},'incomplete'),({'passed':True},'passed')]:
                (root/'result.json').write_text(json.dumps(record))
                self.assertEqual(gates.assess(registry,root)['gates'][0]['status'],state)
            registry['schemaVersion']=0
            with self.assertRaises(ValueError):gates.assess(registry,root)

    def test_archive_rejects_stale_snapshot_and_detects_changed_member(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/'campaign';(root/'source').mkdir(parents=True)
            source=root/'source/input.json';source.write_text('{}')
            (root/'campaign.json').write_text(json.dumps(dict(status='complete',cases=[],codeAndInputSHA256={'input.json':archives.digest(source)})))
            path=Path(tmp)/'evidence.zip'
            archives.archive(root,path);archives.verify(path)
            with self.assertRaises(FileExistsError):archives.archive(root,path)
            source.write_text('changed')
            with self.assertRaisesRegex(ValueError,'Stale'):archives.archive(root,Path(tmp)/'stale.zip')
            changed=Path(tmp)/'changed.zip'
            with zipfile.ZipFile(path) as original,zipfile.ZipFile(changed,'w') as output:
                for name in original.namelist():output.writestr(name,b'changed' if name=='source/input.json' else original.read(name))
            with self.assertRaisesRegex(ValueError,'checksum failed'):archives.verify(changed)


if __name__=='__main__':unittest.main()

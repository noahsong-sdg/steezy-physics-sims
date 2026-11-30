import csv
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from audit_stationary_compatibility import ROOT,HEADER,LEVELS,analyse,audit,load
from run_stationary_compatibility import run

OUT=ROOT/'output/graduate-stationary-compatibility-20261130'


class StationaryTests(unittest.TestCase):
    def test_completed_rows_and_separate_comparisons(self):
        report=audit(OUT)
        self.assertEqual((report['rows'],report['cases']),(540,180))
        self.assertEqual(report['bracketed_cases']+report['unbracketed_cases'],180)
        self.assertEqual(len(report['comparisons']),3*report['bracketed_cases'])
        self.assertFalse(report['qualified'])
        self.assertFalse(report['app_integration_allowed'])

    def test_stale_incomplete_duplicate_and_unavailable_rows_fail(self):
        with (OUT/'results.csv').open() as stream:
            rows=list(csv.reader(stream))
        variants=[rows[:-1],rows+[rows[1]]]
        stale=[r.copy() for r in rows];stale[0][8]='temperature_k';variants.append(stale)
        missing=[r.copy() for r in rows]
        absent=next(r for r in missing[1:] if r[7]=='unbracketed');absent[8]='0';variants.append(missing)
        bad=[r.copy() for r in rows]
        next(r for r in bad[1:] if r[7]=='bracketed')[8]='nan';variants.append(bad)
        with tempfile.TemporaryDirectory() as directory:
            file=Path(directory)/'rows.csv'
            for variant in variants:
                with file.open('w') as stream:csv.writer(stream).writerows(variant)
                with self.assertRaises(ValueError):load(file)

    def test_changed_source_identity_fails(self):
        with patch('audit_stationary_compatibility.sha',return_value='changed'):
            with self.assertRaisesRegex(ValueError,'identity'):audit(OUT)

    def test_failed_balance_and_missing_branch_do_not_pass(self):
        rows=load(OUT/'results.csv')
        key=next(k for k,v in rows.items() if v is not None)
        rows[key]['number_residual']=.1
        with self.assertRaisesRegex(ValueError,'acceptance'):analyse(rows)
        rows=load(OUT/'results.csv');rows[key]=None
        with self.assertRaisesRegex(ValueError,'branch'):analyse(rows)

    def test_existing_campaign_is_not_overwritten(self):
        before=(OUT/'run.json').read_bytes()
        with self.assertRaises(FileExistsError):run(OUT)
        self.assertEqual((OUT/'run.json').read_bytes(),before)

    def test_charge_ceiling_changes_coupling_not_neutral_product(self):
        rows=load(OUT/'results.csv')
        for case in [(1.,1.,1.,7.,1.),(64.,1.,1.,7.,1.)]:
            self.assertNotIn('purity',rows[(*case,1024,2000)])
        a=rows[(1.,1.,1.,7.,1.,1024,2000)]
        b=rows[(64.,1.,1.,7.,1.,1024,2000)]
        self.assertEqual(a['te_ev'],b['te_ev'])
        odds=lambda r:r['ion_fraction_ceiling']/(1-r['ion_fraction_ceiling'])
        self.assertAlmostEqual(odds(b)/odds(a),4096.,places=9)


if __name__=='__main__':unittest.main()

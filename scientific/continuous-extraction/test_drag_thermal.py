import csv
import json
import tempfile
import unittest
from pathlib import Path
from audit_drag_thermal import HEADER, OUT, analyse, load
import refine_drag_thermal


class ThermalTests(unittest.TestCase):
    def test_partition_has_one_energy_destination(self):
        rows=load(OUT/'drag-thermal.csv')
        analyse(rows)
        bad={k:dict(v) for k,v in rows.items()}
        key=next(k for k in bad if k[1]==.5)
        bad[key]['returned_drag_w']*=2
        with self.assertRaises(ValueError):
            analyse(bad)

    def test_failed_refinement_does_not_admit_app_results(self):
        rows=load(OUT/'drag-thermal.csv')
        key=next(k for k in rows if k[3]==64)
        rows[key]['purity']*=1.1
        result=analyse(rows)
        self.assertEqual(result['status'],'DRAG_THERMAL_NUMERICAL_LIMIT')
        self.assertFalse(result['app_integration_allowed'])

    def test_stale_and_incomplete_persistence(self):
        with (OUT/'drag-thermal.csv').open() as stream:
            lines=list(csv.reader(stream))
        nan=[r.copy() for r in lines]
        nan[1][HEADER.index('temperature_k')]='nan'
        stale=[r.copy() for r in lines]
        stale[0][1]='unaccounted_heating'
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'rows.csv'
            for variant in (lines[:-1],lines+[lines[1]],nan,stale):
                with path.open('w') as stream:
                    csv.writer(stream).writerows(variant)
                with self.assertRaises(ValueError):
                    load(path)

    def test_followup_preserves_initial_limits(self):
        result=json.loads((OUT/'thermal-refinement.json').read_text())
        self.assertEqual(result['status'],'THERMAL_REFINEMENT_PASS')
        self.assertTrue(result['balances_passed'])
        self.assertTrue(all(c['passed'] for c in result['comparisons']))
        self.assertFalse(result['qualified'])
        self.assertFalse(result['app_integration_allowed'])
        self.assertEqual(len(refine_drag_thermal.load(OUT/'thermal-refinement.csv')),9)
        initial=json.loads((OUT/'thermal-evidence.json').read_text())
        self.assertEqual(initial['refinement_passes'],15)
        self.assertEqual(initial['refinement_comparisons'],18)


if __name__=='__main__':
    unittest.main()

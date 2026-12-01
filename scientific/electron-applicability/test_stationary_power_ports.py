import json
import unittest
from unittest.mock import patch
from audit_stationary_compatibility import ROOT
from stationary_power_ports import evaluate,ports

OUT=ROOT/'output/graduate-stationary-compatibility-20261130'


class PowerPortTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parent=json.loads((OUT/'audit.json').read_text())
        cls.row=next(r for r in cls.parent['finest'] if r['case']==[64.,1.,1.,7.,1.])

    def test_complete_audit_including_hash_metadata_is_compared(self):
        result=evaluate(OUT)
        self.assertEqual(len(result['rows']),48)
        self.assertFalse(result['qualified'])
        changed=dict(self.parent,qualified=True)
        with patch('stationary_power_ports.audit',return_value=changed):
            with self.assertRaisesRegex(ValueError,'differs'):evaluate(OUT)

    def test_mechanical_work_is_not_only_ohmic_power(self):
        r=ports(self.row['case'],self.row,8500.)
        self.assertAlmostEqual(r['ion_work_w'],r['neutral_work_w']+r['slip_heat_w'],places=8)
        self.assertGreater(r['conditional_external_minimum_w'],self.row['ohmic_w'])
        lower=ports(self.row['case'],self.row,charge_scale=.5)
        self.assertAlmostEqual(lower['slip_heat_w']/r['slip_heat_w'],2.,places=12)

    def test_current_scaling_cancels_only_after_the_charge_ceiling_changes(self):
        small=next(r for r in self.parent['finest'] if r['case']==[1.,1.,1.,7.,1.])
        a=ports(small['case'],small);b=ports(self.row['case'],self.row)
        self.assertAlmostEqual(a['slip_heat_w']/b['slip_heat_w'],1.,places=12)
        self.assertAlmostEqual(a['ion_slip_rad_s']/b['ion_slip_rad_s'],64.,places=10)

    def test_invalid_domain_has_no_clamp(self):
        for value in [-1.,float('nan'),float('inf')]:
            with self.assertRaises(ValueError):ports(self.row['case'],self.row,value)
        for value in [0.,1.1,float('nan')]:
            with self.assertRaises(ValueError):ports(self.row['case'],self.row,charge_scale=value)


if __name__=='__main__':unittest.main()

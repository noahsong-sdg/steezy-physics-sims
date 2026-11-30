"""Check measurement intervals and preserve unsupported or zero-valued observations."""
import unittest
import json
from pathlib import Path
import tempfile
import numpy as np
from compare_excitation_measurements import compare
from verify_excitation_measurements import verify


class MeasurementComparisons(unittest.TestCase):
    def test_nodes_interpolation_and_asymmetric_interval_endpoints(self):
        table=[[1.,2.],[3.,4.],[10.,8.]]
        self.assertEqual(compare(table,[3.,3.,1.,.5])['predictedM2'],4.)
        self.assertTrue(compare(table,[3.,3.,1.,.5])['insideSuppliedInterval'])
        self.assertTrue(compare(table,[1.,3.,1.,1.])['insideSuppliedInterval'])
        self.assertFalse(compare(table,[3.,3.,.5,.5])['insideSuppliedInterval'])
        self.assertEqual(compare(table,[2.,3.,1.,1.])['ratio'],1.)
        self.assertEqual(compare(table,[3.,4.,1.,1.],True)['ratio'],1.)
        self.assertIsNone(compare(table,[2.,3.,0.,1.])['insideSuppliedInterval'])
        self.assertIsNone(compare(table,[2.,0.,1.,1.])['ratio'])
        self.assertIn('excluded',compare(table,[.5,3.,1.,1.]))

    def test_invalid_physical_or_numerical_inputs_are_rejected(self):
        for table,point in [([[2.,1.],[1.,1.]],[1.,1.,1.,1.]),
                ([[1.,1.],[2.,1.]],[1.,-1.,1.,1.]),([[1.,1.],[2.,1.]],[1.,1.,-1.,1.]),
                ([[1.,1.],[2.,np.nan]],[1.,1.,1.,1.])]:
            with self.assertRaises(ValueError):compare(table,point)


    def test_stale_counts_and_false_admission_reject_before_artifact_access(self):
        for count,physical in [(72,False),(73,True)]:
            with self.subTest(count=count,physical=physical),tempfile.TemporaryDirectory() as directory:
                root=Path(directory);summary=root/'summary.json'
                summary.write_text(json.dumps(dict(pointCount=count,diagnosticCount=292,
                    beamConvolutionApplied=False,normalizationFitted=False,uncertaintyQualified=False,
                    physicalValidation=physical,appIntegrationAllowed=False)))
                with self.assertRaises(AssertionError):verify(summary,root/'absent',root/'ccc',root/'nifs')


if __name__=='__main__':unittest.main()

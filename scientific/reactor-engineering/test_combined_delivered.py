import unittest
import numpy as np
from combined_delivered import overlap, remap


class MappingTests(unittest.TestCase):
    def test_radial_volume_and_depth_overlap_conserve_power(self):
        record = dict(rM=[0.,2.],zM=[0.,4.])
        result = remap(record,[[8.]],[0.,1.,2.],[0.,1.,4.])
        np.testing.assert_allclose(result,[[.5,1.5],[1.5,4.5]],rtol=0,atol=1e-14)
        self.assertEqual(result.sum(),8.)
        np.testing.assert_array_equal(remap(record,[[8.]],[0.,2.],[0.,4.]),[[8.]])

    def test_different_domain_stale_shape_and_bad_fields_fail(self):
        with self.assertRaisesRegex(ValueError,'domains differ'): overlap([0.,2.],[0.,3.],True)
        with self.assertRaisesRegex(ValueError,'increase'): overlap([0.,0.],[0.,0.])
        for values in [[[1.,2.]],[[-1.]],[[float('nan')]]]:
            with self.assertRaisesRegex(ValueError,'stale'): remap(dict(rM=[0.,2.],zM=[0.,4.]),values,[0.,2.],[0.,4.])



class SummaryTests(unittest.TestCase):
    def test_complete_summary_serializes_numpy_refinement_results(self):
        import json
        from pathlib import Path
        import tempfile
        from unittest.mock import patch
        import combined_delivered as study
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            out = root/'new'; (out/'transport-v2').mkdir(parents=True)
            retained = root/'output/graduate-target-joint-20261129'; retained.mkdir(parents=True)
            rows, identities = [], []
            for backing in ['copper', 'stainless316']:
                folder = retained/f'{backing}-joint-2'; folder.mkdir()
                source = dict(source={},config={},history=[
                    dict(neutronRateS=1.,beamOn=True,cellDepositedPowerW=[0.],assemblyHeatW=0.),
                    dict(neutronRateS=0.,beamOn=False,cellDepositedPowerW=[0.],assemblyHeatW=0.)])
                (folder/'input.json').write_text(json.dumps(source))
                (folder/'case.json').write_text(json.dumps(dict(coolant=dict(inletK=293.15))))
                identities.append(dict(backing=backing,level=2,maximumK=400.,
                    inputSHA256=study.sha(folder/'input.json'),caseSHA256=study.sha(folder/'case.json')))
                (out/f'transport-v2/{backing}-source.json').write_text(json.dumps(dict(beam={},result=dict(neutronRateS=1.))))
                for i in range(4):
                    rows.append(dict(backing=backing,rings=2 if i<2 else 4,depth=8 if i<2 else 16,
                        seed=101 if i%2==0 else 202,artifactSHA256={},rM=[0.,1.],zM=[0.,1.],
                        neutronW=[[1.]],neutronSEW=[[.01]],otherW=[[.1]],
                        otherTotalW=.1,otherTotalConservativeSEW=.01))
            (retained/'campaign.json').write_text(json.dumps(dict(jointCases=identities)))
            (out/'transport-v2/transport.json').write_text(json.dumps(dict(complete=True,dependencies={},runs=rows)))

            def solve(source, case, additional_power, retain_fields):
                energy = float(additional_power[0].sum())
                return dict(history=[dict(timeS=0.,maximumK=293.15,energyResidualJ=0.,depositedJ=0.),
                    dict(timeS=1.,maximumK=293.151,energyResidualJ=0.,depositedJ=energy)])

            with patch.object(study,'ROOT',root), patch.object(study,'OUT',out), \
                 patch.object(study,'grids',return_value=([0.,1.],[0.,1.])), patch.object(study,'solve',side_effect=solve):
                study.main()
            result = json.loads((out/'combined-heating.json').read_text())
            self.assertIs(result['complete'],True)
            self.assertIs(result['numericalChecksPassed'],True)
            self.assertEqual(len(result['backings']),2)
            self.assertTrue(all(row['refinementPassed'] is True for row in result['backings']))


if __name__=='__main__': unittest.main()

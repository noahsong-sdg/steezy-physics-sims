"""Keep energy fractions, particle counts, and receipt generations distinct."""
from copy import deepcopy
import unittest
from run_electron_scattering import check_result


class ScatteringReceiptTest(unittest.TestCase):
    def receipt(self):
        scores=[dict(sum=0.,energyRatio=0.,ratioSE=0.) for _ in range(36)]
        scores[0].update(sum=20.,energyRatio=.2,ratioSE=.01)
        scores[16].update(sum=30.,energyRatio=.3,ratioSE=.02)
        scores[32].update(sum=50.,energyRatio=.5,ratioSE=.03)
        scores[33].update(sum=10.,energyRatio=.1,ratioSE=.01)
        scores[34]=dict(scores[0]);scores[35]=dict(scores[16])
        return dict(events=100,inputEV=100.,maxRelativeEnergyResidual=1e-12,scores=scores,
            backscatterCountPerPrimary=.1,backscatterCountSE=.01)

    def test_particle_count_is_not_added_to_energy_balance(self):
        row=self.receipt();before=deepcopy(row);result=check_result(row)
        self.assertEqual(result['filmFraction'],.2);self.assertEqual(result['backingFraction'],.3)
        self.assertEqual(result['escapeFraction'],.5);self.assertEqual(result['backscatterCountPerPrimary'],.1)
        self.assertEqual(row,before)

    def test_failed_event_or_total_balance_is_rejected(self):
        row=self.receipt();row['maxRelativeEnergyResidual']=1e-4
        with self.assertRaises(ValueError):check_result(row)
        row=self.receipt();row['scores'][32]['energyRatio']=.4
        with self.assertRaises(ValueError):check_result(row)

    def test_nonfinite_and_negative_scores_are_rejected(self):
        for value in (float('nan'),float('inf'),-.1):
            row=self.receipt();row['scores'][0]['ratioSE']=value
            with self.assertRaises(ValueError):check_result(row)

    def test_old_straight_path_receipt_cannot_enter_scattering_checks(self):
        with self.assertRaisesRegex(ValueError,'Incomplete native scattering'):
            check_result(dict(qualified=False,cases=[],fractions=[.02,.49,.49]))

    def test_nonfinite_source_and_inconsistent_depth_totals_are_rejected(self):
        row=self.receipt();row['inputEV']=float('inf')
        with self.assertRaises(ValueError):check_result(row)
        row=self.receipt();row['scores'][34]['energyRatio']=.1
        with self.assertRaisesRegex(ValueError,'Depth scores disagree'):check_result(row)


if __name__=='__main__':unittest.main()

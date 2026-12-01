"""Check matching histories, passive bounds, and the energy gate."""
import unittest
import numpy as np
from capacity_nuclear_response import compare


class ResponseTest(unittest.TestCase):
    def setUp(self):
        self.primary = dict(timesS=[0., 1.], peakK=[300., 310.])
        self.response = dict(history=[dict(timeS=0., maximumK=300., energyResidualJ=0., depositedJ=0.),
            dict(timeS=1., maximumK=300.2, energyResidualJ=1e-10, depositedJ=2.)])

    def check_response(self):
        return compare(self.primary, self.response, 300., np.array([1., 0.]), np.array([2.]))

    def test_positive_combined_bracket(self):
        self.assertEqual(self.check_response()['combinedPeakBracketK'], [310., 310.2])

    def test_stale_primary_times(self):
        self.primary['timesS'] = [0., 2.]
        with self.assertRaisesRegex(ValueError, 'times differ'):
            self.check_response()

    def test_source_integral_mismatch(self):
        self.response['history'][-1]['depositedJ'] = 3.
        with self.assertRaisesRegex(ValueError, 'energy audit'):
            self.check_response()

    def test_negative_and_nonfinite_response(self):
        for value in (299., float('nan')):
            self.response['history'][-1]['maximumK'] = value
            with self.assertRaisesRegex(ValueError, 'passive response'):
                self.check_response()

class AuditTest(unittest.TestCase):
    def test_retained_operator_mismatch(self):
        import json
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        import audit_capacity_nuclear_response as audit_module
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            for name in ('film-capacity-v2', 'film-capacity-extension', 'response'):
                (root/name).mkdir()
            cases, old, new = [], [], []
            for backing in ('copper', 'stainless316'):
                for capacity in (50000., 100000.):
                    identity = dict(backing=backing, filmCapacityJm3K=capacity)
                    primary = dict(radialCells=128, coolantCells=64, maxStepS=.00078125,
                        timesS=[0., 1.], peakK=[300., 310.])
                    fine = dict(primary, radialCells=256, coolantCells=128, maxStepS=.000390625)
                    old.append(dict(identity, levels=[primary]))
                    new.append(dict(identity, fine=fine))
                    levels = []
                    for p in (primary, fine):
                        row = {k: v for k, v in p.items() if k != 'peakK'}
                        row.update(riseK=[0., .001], addedPowerW=2., addedEnergyJ=2., residualJ=0.,
                            integralDifferenceJ=0., combinedPeakBracketK=[310., 310.001])
                        levels.append(row)
                        (root/'response'/f'{backing}-{int(capacity)}-{p["radialCells"]}.json').write_text(json.dumps(row))
                    cases.append(dict(identity, sourceDrift=0., levels=levels, differenceK=0., numericalPassed=True))
            for name, rows in (('film-capacity-v2', old), ('film-capacity-extension', new)):
                (root/name/'campaign.json').write_text(json.dumps(dict(cases=rows)))
            result = dict(cases=cases, status='NUMERICAL_PASS', qualified=False, appIntegrationAllowed=False, sha256={})
            path = root/'response/campaign.json'
            path.write_text(json.dumps(result))
            with patch.object(audit_module, 'PARENT', root):
                self.assertEqual(audit_module.audit(root/'response')['status'], 'NUMERICAL_PASS')
                cases[0]['levels'][0]['coolantCells'] = 16
                path.write_text(json.dumps(result))
                with self.assertRaisesRegex(ValueError, 'Stale thermal operator'):
                    audit_module.audit(root/'response')


if __name__ == '__main__':
    unittest.main()

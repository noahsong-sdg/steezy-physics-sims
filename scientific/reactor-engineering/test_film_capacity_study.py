from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import film_capacity_study as study
from audit_film_capacity import check_level


class FilmTests(unittest.TestCase):
    def test_only_capacity_changes(self):
        source = {'config': {'filmHeatCapacityJm3K': 2e6}, 'history': [{'power': 2}]}
        result = study.changed(source, 50000)
        expected = deepcopy(source); expected['config']['filmHeatCapacityJm3K'] = 50000
        self.assertEqual(result, expected)
        self.assertEqual(source['config']['filmHeatCapacityJm3K'], 2e6)
        for invalid in (0, -1, float('nan')):
            with self.assertRaises(ValueError):
                study.changed(source, invalid)

    def test_failed_and_mismatched_levels_remain_failed(self):
        rows = [dict(timesS=[0, 1], peakK=[293, v], energyPassed=True) for v in (300., 301., 302.)]
        self.assertFalse(study.verdict(rows)['numericalPassed'])
        rows[-1]['timesS'] = [0, 2]
        with self.assertRaises(ValueError):
            study.verdict(rows)

    def test_stale_energy_verdict_and_nonfinite_history_are_rejected(self):
        row = dict(timesS=[0, 1], peakK=[293, 300], maximumResidualJ=0., depositedJ=1., energyPassed=True)
        check_level(row)
        row['maximumResidualJ'] = .1
        with self.assertRaises(ValueError):
            check_level(row)
        row['maximumResidualJ'] = 0.; row['peakK'][-1] = float('nan')
        with self.assertRaises(ValueError):
            check_level(row)

    def test_relative_output_path_keeps_complete_receipt(self):
        def response(source, settings, retain_fields):
            return dict(history=[dict(timeS=r['timeS'], maximumK=293.15, energyResidualJ=0., depositedJ=0.) for r in source['history']],
                numericalBackend={'testDouble': True}, singlePhaseLimitExceeded=False)
        with tempfile.TemporaryDirectory(dir=study.ROOT/'output') as directory:
            folder = Path(directory)/'campaign'
            relative = folder.relative_to(Path.cwd())
            with patch.object(study, 'solve', side_effect=response):
                study.run(relative)
            record = json.loads((folder/'campaign.json').read_text())
            self.assertEqual(record['status'], 'NUMERICAL_PASS')
            self.assertEqual(len(record['cases']), 4)
            self.assertEqual(len(list(folder.glob('*-32.json'))), 4)
            for name, digest in record['sha256'].items():
                self.assertEqual(study.sha(study.ROOT/name), digest)


if __name__ == '__main__':
    unittest.main()

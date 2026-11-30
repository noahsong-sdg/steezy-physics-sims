"""Retain a bad numerical source record without admitting the complete set."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from inventory_nifs_all_states import inventory
from inventory_nifs_excitation import records
from test_inventory_nifs_excitation import FIXTURE


class AllStateInventoryControls(unittest.TestCase):
    def test_preserves_bad_record_and_strict_rejection(self):
        bad = FIXTURE.replace('Record No=123', 'Record No=456').replace('1e-16', '-1e-16')
        result = inventory(FIXTURE+bad)
        self.assertEqual([r['passed'] for r in result], [True, False])
        self.assertEqual(result[1]['recordNo'], 456)
        self.assertEqual(result[1]['negativeColumnCounts'], [0, 1, 0, 0])
        with self.assertRaises(ValueError): records(FIXTURE+bad)

    def test_cli_retains_failed_status_and_summary(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); source = root/'source.html'; output = root/'summary.json'
            source.write_text(FIXTURE.replace('1e-16', '-1e-16'))
            result = subprocess.run([sys.executable, str(Path(__file__).with_name('inventory_nifs_all_states.py')), str(source), str(output), str(root/'private.json')], capture_output=True, text=True)
            self.assertEqual(result.returncode, 1)
            summary = json.loads(output.read_text())
            self.assertEqual(summary['passingRecords'], 0)
            self.assertFalse(summary['completeSetAdmitted'])
            self.assertEqual(summary['failedRecords'][0]['recordNo'], 123)

    def test_duplicates_still_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Duplicate source'): inventory(FIXTURE+FIXTURE)


if __name__ == '__main__':
    unittest.main()

"""Check transport snapshot positions against raw endpoints and reject truncated input."""

from collections import deque
from itertools import islice
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from export_transport import export
from export_transport_atoms import snapshots


class TransportAtomsTest(unittest.TestCase):
    source_run = Path(__file__).resolve().parents[2] / 'scientific/antares/runs/transport-l12-480ps-seed829173'

    def test_actual_positions_and_complete_times(self):
        result = snapshots(self.source_run)
        self.assertEqual(result['kind'], 'sic-transport-snapshots-v1')
        self.assertEqual(result['sourceSnapshotCount'], 641)
        self.assertEqual([frame['timePs'] for frame in result['frames']], list(range(0, 481, 3)))
        self.assertEqual([result['species'].count(s) for s in [1, 2]], [432, 432])
        raw = self.source_run / 'trajectory.lammpstrj'
        with raw.open() as stream:
            first = list(islice(stream, 9, 873))
        with raw.open() as stream:
            last = list(deque(stream, maxlen=864))
        for frame, rows in zip([result['frames'][0], result['frames'][-1]], [first, last], strict=True):
            self.assertEqual(frame['positions'], [[float(v) for v in row.split()[2:5]] for row in rows])
        self.assertEqual(result['checks'], export(self.source_run)['analysis']['checks'])

    def test_truncated_record_is_rejected(self):
        transport = export(self.source_run)
        with tempfile.TemporaryDirectory() as directory:
            run = Path(directory)
            with (self.source_run / 'trajectory.lammpstrj').open() as source:
                header = ''.join(islice(source, 9))
            (run / 'trajectory.lammpstrj').write_text(header)
            with patch('export_transport_atoms.export', return_value=transport):
                with self.assertRaisesRegex(ValueError, 'truncated atom record'):
                    snapshots(run)

    def test_invalid_snapshot_stride_is_rejected(self):
        for stride in [0, -1, 1.5, True]:
            with self.subTest(stride=stride), self.assertRaises(ValueError):
                snapshots(self.source_run, stride)


if __name__ == '__main__':
    unittest.main()

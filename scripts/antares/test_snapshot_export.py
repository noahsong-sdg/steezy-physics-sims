"""Check recorded-frame selection without synthesizing intermediate positions."""

import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from export_sic_pilot import export


class SnapshotExportTest(unittest.TestCase):
    def test_stride_preserves_source_frames_and_the_last_frame(self):
        with tempfile.TemporaryDirectory() as directory:
            run = Path(directory)
            (run / 'summary.json').write_text(json.dumps({'atoms': 2, 'timestep_fs': .075, 'production_steps': 4000}))
            (run / 'verification.json').write_text(json.dumps({'checks': {'synthetic': True}}))
            trajectory = ''.join(
                f'ITEM: TIMESTEP\n{step}\nITEM: NUMBER OF ATOMS\n2\nITEM: BOX BOUNDS pp pp pp\n'
                f'0 10\n0 10\n0 10\nITEM: ATOMS id type x y z vx vy vz\n1 1 {step/1000} 0 0 0 0 0\n2 2 1 1 1 0 0 0\n'
                for step in range(0, 4001, 1000))
            (run / 'trajectory.lammpstrj').write_text(trajectory)
            (run / 'nve.dat').write_text('0 1500 -10 0\n4000 1501 -10 0\n')
            target = run / 'record.json'
            export(run, target, 3)
            data = json.loads(target.read_text())
            self.assertEqual(data['sourceSnapshotCount'], 5)
            self.assertEqual(data['snapshotStride'], 3)
            self.assertEqual([frame['positions'][0][0] for frame in data['frames']], [0, 3, 4])
            self.assertAlmostEqual(data['frames'][-1]['timePs'], .3)
            self.assertEqual(len(data['temperature']), 2)
            self.assertEqual(data['trajectorySha256'], hashlib.sha256(trajectory.encode()).hexdigest())
            with self.assertRaises(ValueError):
                export(run, target, 0)


if __name__ == '__main__':
    unittest.main()

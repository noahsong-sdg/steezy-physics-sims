"""Export identified snapshots from a completed reservoir-driven transport record."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

from export_transport import export


def snapshots(run, stride=4):
    if not isinstance(stride, int) or isinstance(stride, bool) or stride < 1:
        raise ValueError('Use a positive integer snapshot stride.')
    transport = export(run)
    p = transport['parameters']
    raw = run / 'trajectory.lammpstrj'
    frames, identities, bounds = [], None, None
    count = 0
    with raw.open() as stream:
        while line := stream.readline():
            if line.strip() != 'ITEM: TIMESTEP':
                raise ValueError('Expected a complete snapshot header.')
            step = int(stream.readline())
            if stream.readline().strip() != 'ITEM: NUMBER OF ATOMS':
                raise ValueError('Expected the snapshot atom count.')
            atoms = int(stream.readline())
            if atoms != p['atoms'] or stream.readline().strip() != 'ITEM: BOX BOUNDS pp pp pp':
                raise ValueError('Snapshot atoms or periodic boundaries differ from the transport record.')
            box = [[float(v) for v in stream.readline().split()] for _ in range(3)]
            if (any(len(axis) != 2 or not np.isfinite(axis).all() or axis[1] <= axis[0] for axis in box)
                    or (bounds is not None and box != bounds)):
                raise ValueError('Transport snapshots require one finite fixed box.')
            bounds = box
            if stream.readline().strip() != 'ITEM: ATOMS id type x y z vx vy vz':
                raise ValueError('Expected the recorded atom identities, positions, and velocities.')
            rows = [stream.readline().split() for _ in range(atoms)]
            if any(len(row) != 8 for row in rows):
                raise ValueError('The snapshot has a truncated atom record.')
            current = [(int(row[0]), int(row[1])) for row in rows]
            positions = [[float(v) for v in row[2:5]] for row in rows]
            if (step != count * 10000 or not np.isfinite(positions).all()
                    or [identity[0] for identity in current] != list(range(1, atoms + 1))
                    or any(identity[1] not in [1, 2] for identity in current)
                    or (identities is not None and current != identities)):
                raise ValueError('Snapshot times, atom identities, or positions are invalid.')
            identities = current
            if count % stride == 0 or step == p['measurement']:
                frames.append({'timePs': step * p['timestep_fs'] / 1000, 'positions': positions})
            count += 1
    if count != p['measurement'] // 10000 + 1:
        raise ValueError('The snapshot sequence does not cover the complete measurement.')
    silicon = 4 * p['transverse'] ** 2 * p['length']
    if [sum(identity[1] == species for identity in identities) for species in [1, 2]] != [silicon, p['atoms'] - silicon]:
        raise ValueError('Snapshot species counts differ from the declared SiC crystal.')
    if not np.allclose([axis[1] - axis[0] for axis in bounds], p['box_lengths_A'], rtol=0, atol=1e-10):
        raise ValueError('Snapshot box lengths differ from transport metadata.')
    digest = hashlib.sha256()
    with raw.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return {'kind': 'sic-transport-snapshots-v1', 'run': run.name,
            'parameters': p, 'boundsA': bounds, 'species': [identity[1] for identity in identities],
            'frames': frames, 'sourceSnapshotCount': count, 'snapshotStride': stride,
            'temperature': [[row[0] * p['timestep_fs'] / 1000, row[1]] for row in np.loadtxt(run / 'energy.dat')],
            'trajectorySha256': digest.hexdigest(), 'sourceSha256': transport['sourceSha256'],
            'checks': transport['analysis']['checks'],
            'notice': 'Recorded reservoir-driven positions. Playback speed is illustrative. Local checks do not establish bulk conductivity or defect effects.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--stride', type=int, default=4)
    args = parser.parse_args()
    result = snapshots(args.run, args.stride)
    args.output.write_text(json.dumps(result, separators=(',', ':'), allow_nan=False) + '\n')
    print(f'Exported {len(result["frames"])} of {result["sourceSnapshotCount"]} transport snapshots.')

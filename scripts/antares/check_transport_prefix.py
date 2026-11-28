"""Check that a completed transport extension retains the shorter raw trajectory."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

from analyze_transport import read_profiles
from export_transport import export


def check(short, long):
    # Export validates complete measurements before any prefix claim is made.
    records = [export(run) for run in [short, long]]
    a, b = [record['parameters'] for record in records]
    keys = set(a) | set(b)
    # Legacy exports derive the same width; its provenance label is not a physical setting.
    if (any(a.get(key) != b.get(key) for key in keys if key not in ['measurement', 'reservoir_width_basis'])
            or b['measurement'] <= a['measurement']):
        raise ValueError('Only measurement duration can change in a trajectory extension.')
    hashes = {}
    for name in ['npt.dat', 'nvt.dat', 'prepared.data', 'measurement-initial.data']:
        data = (short / name).read_bytes()
        if data != (long / name).read_bytes():
            raise ValueError(f'Preparation differs: {name}')
        hashes[name] = hashlib.sha256(data).hexdigest()
    energy = [np.loadtxt(run / 'energy.dat') for run in [short, long]]
    profiles = [read_profiles(run / 'temperature.profile') for run in [short, long]]
    if not np.array_equal(energy[0], energy[1][:len(energy[0])]):
        raise ValueError('The complete shorter energy record is not an exact prefix.')
    count = len(profiles[0][0])
    if any(not np.array_equal(a, b[:count]) for a, b in zip(profiles[0], profiles[1], strict=True)):
        raise ValueError('The complete shorter profile record is not an exact prefix.')
    return {'kind': 'sic-transport-prefix-check-v1', 'short_run': short.name,
            'long_run': long.name, 'preparationSha256': hashes,
            'sourceSha256': [record['sourceSha256'] for record in records],
            'matching_energy_rows': len(energy[0]), 'matching_profile_blocks': count,
            'scope': 'Trajectory identity only; not independent replication or transport qualification.',
            'passed': True}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('short', type=Path)
    parser.add_argument('long', type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    report = check(args.short, args.long)
    args.output.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    print(json.dumps(report, indent=2))

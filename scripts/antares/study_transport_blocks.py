"""Recompute finite-cell conductivity over matched, nonoverlapping time blocks."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from analyze_transport import estimate, read_profiles


def block_estimates(steps, profiles, energy, lengths, timestep_fs, frames_per_block):
    if (not isinstance(frames_per_block, int) or frames_per_block < 1
            or len(steps) % frames_per_block or len(steps) // frames_per_block < 4):
        raise ValueError('Use equal blocks with at least four complete blocks.')
    if (len(steps) != len(profiles) or len(steps) < 4
            or not np.array_equal(steps, np.arange(10000, steps[-1] + 1, 10000))
            or energy.ndim != 2 or energy.shape[1] != 9
            or not np.isfinite(profiles).all() or not np.isfinite(energy).all()):
        raise ValueError('Expected complete finite profile and energy records.')
    if not np.array_equal(energy[:, 0], np.arange(0, steps[-1] + 1, 1000)):
        raise ValueError('Expected matching energy samples at every 1000 steps.')
    blocks = []
    for start in range(0, len(steps), frames_per_block):
        end = start + frames_per_block
        first, last = int(steps[start] - 10000), int(steps[end - 1])
        subset = energy[(energy[:, 0] >= first) & (energy[:, 0] <= last)]
        result = estimate(subset, profiles[start:end], lengths, timestep_fs)
        blocks.append({'start_step': first, 'end_step': last, 'result': result})
    ks = [b['result']['conductivity_W_per_mK'] for b in blocks]
    valid = all(k is not None and np.isfinite(k) and k > 0 for k in ks)
    return {'frames_per_block': frames_per_block,
            'block_duration_ps': frames_per_block * 10000 * timestep_fs / 1000,
            'blocks': blocks,
            'mean_block_conductivity_W_per_mK': float(np.mean(ks)) if valid else None,
            'block_standard_error_W_per_mK': float(np.std(ks, ddof=1) / np.sqrt(len(ks))) if valid else None,
            'scope': 'Conditional block error only; stationarity and block independence remain unverified.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run', type=Path)
    parser.add_argument('--frames-per-block', type=int, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    metadata = json.loads((args.run / 'metadata.json').read_text())
    steps, profiles = read_profiles(args.run / 'temperature.profile')
    energy = np.loadtxt(args.run / 'energy.dat')
    result = block_estimates(steps, profiles, energy, metadata['box_lengths_A'],
                             metadata['timestep_fs'], args.frames_per_block)
    result['source_sha256'] = {name: hashlib.sha256((args.run / name).read_bytes()).hexdigest()
                               for name in ['metadata.json', 'temperature.profile', 'energy.dat']}
    with args.output.open('x') as stream:
        json.dump(result, stream, indent=2, allow_nan=False)
        stream.write('\n')


if __name__ == '__main__':
    main()

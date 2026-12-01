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
    # Ratio-of-means jackknife avoids Jensen's-inequality upward bias of mean(J_b / |g_b|) on noisy gradients.
    fluxes = np.array([b['result']['one_path_flux_eV_per_ps_A2'] for b in blocks], dtype=float)
    slopes = np.array([
        np.mean([abs(br['slope_K_per_A']) for br in b['result']['branches']])
        for b in blocks
    ], dtype=float)
    rom_valid = bool(np.isfinite(fluxes).all() and np.isfinite(slopes).all() and slopes.mean() > 1e-12)
    if rom_valid:
        conv = 1602.176634
        rom_k = float(fluxes.mean() * conv / slopes.mean())
        n_b = len(blocks)
        jk = np.array([
            ((fluxes.sum() - fluxes[i]) / (n_b - 1)) * conv / ((slopes.sum() - slopes[i]) / (n_b - 1))
            for i in range(n_b)
        ])
        jk_se = float(np.sqrt((n_b - 1) / n_b * np.sum((jk - jk.mean()) ** 2)))
    else:
        rom_k, jk_se = None, None
    return {'frames_per_block': frames_per_block,
            'block_duration_ps': frames_per_block * 10000 * timestep_fs / 1000,
            'blocks': blocks,
            'mean_block_conductivity_W_per_mK': float(np.mean(ks)) if valid else None,
            'block_standard_error_W_per_mK': float(np.std(ks, ddof=1) / np.sqrt(len(ks))) if valid else None,
            'ratio_of_means_conductivity_W_per_mK': rom_k,
            'jackknife_standard_error_W_per_mK': jk_se,
            'scope': 'Conditional block error only; ratio_of_means_conductivity_W_per_mK removes Jensen bias on noisy gradients; stationarity and block independence remain unverified.'}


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

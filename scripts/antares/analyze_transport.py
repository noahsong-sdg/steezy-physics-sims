"""Analyze retained reservoir powers and both periodic temperature branches."""

import argparse
import json
from pathlib import Path

import numpy as np

CONVERSION = 1602.176634  # eV/(ps angstrom K) to W/(m K)


def expected_atom_count(metadata):
    sites = 8 * metadata['transverse'] ** 2 * metadata['length']
    vacancy = metadata.get('vacancy')
    if vacancy is None:
        return sites
    if (vacancy.get('species') != 'C' or vacancy.get('count') != 1
            or vacancy.get('original_lattice_sites') != sites
            or vacancy.get('fraction_of_original_sites') != 1 / sites
            or not isinstance(vacancy.get('removed_atom_id'), int)
            or not 1 <= vacancy['removed_atom_id'] <= sites):
        raise ValueError('Expected one identified carbon vacancy relative to the original lattice sites.')
    return sites - 1


def read_profiles(path):
    rows = [line.split() for line in path.read_text().splitlines() if line and not line.startswith('#')]
    steps, profiles = [], []
    cursor = 0
    while cursor < len(rows):
        step, count, _ = rows[cursor]
        count = int(count)
        block = np.array(rows[cursor + 1:cursor + 1 + count], dtype=float)
        if block.shape != (24, 7):
            raise ValueError('Expected 24 profile bins with temperature and velocity columns.')
        steps.append(int(step))
        profiles.append(block)
        cursor += count + 1
    return np.array(steps), np.array(profiles)


def line_fit(x, y):
    slope, intercept = np.polyfit(x, y, 1)
    residual = float(np.sum((y - (slope * x + intercept)) ** 2))
    variation = float(np.sum((y - y.mean()) ** 2))
    return float(slope), 1 - residual / variation if variation > 0 else 0.0


def estimate(energy, profiles, lengths, timestep_fs):
    t = energy[:, 0] * timestep_fs / 1000
    hot, _ = line_fit(t, energy[:, 4])
    cold, _ = line_fit(t, energy[:, 5])
    power = (abs(hot) + abs(cold)) / 2
    flux = power / (2 * lengths[0] * lengths[1])
    hot_temperature = float(energy[:, 6].mean())
    cold_temperature = float(energy[:, 7].mean())
    bath_difference = hot_temperature - cold_temperature
    # This finite-cell observable uses measured baths, without an assumed path length.
    conductance = flux * CONVERSION * 1e10 / bath_difference if bath_difference > 0 else None
    mean_profile = profiles.mean(axis=0)
    branches = []
    for indices in [np.arange(3, 11), np.arange(15, 23)]:
        z = mean_profile[indices, 1] * lengths[2]
        slope, r2 = line_fit(z, mean_profile[indices, 3])
        branches.append({'slope_K_per_A': slope, 'r_squared': r2,
                         'conductivity_W_per_mK': flux * CONVERSION / abs(slope) if abs(slope) > 1e-12 else None})
    values = [b['conductivity_W_per_mK'] for b in branches]
    k = float(np.mean(values)) if all(v is not None for v in values) else None
    # Exact parallel-path harmonic-gradient average (P_tot = A * (k0 |g0| + k1 |g1|)):
    # when a single-branch defect breaks z -> -z symmetry, J_0 != J_1 and the naive P/(2A) per-branch
    # average over-weights the flatter pristine branch.
    abs_slopes = [abs(b['slope_K_per_A']) for b in branches]
    slope_sum = sum(abs_slopes)
    k_parallel = float(2.0 * flux * CONVERSION / slope_sum) if slope_sum > 1e-12 else None
    branch_asymmetry = float(abs(abs_slopes[0] - abs_slopes[1]) / (0.5 * slope_sum)) if slope_sum > 1e-12 else None
    conserved_slope, _ = line_fit(t, energy[:, 8])
    return {'hot_reservoir_slope_eV_per_ps': hot, 'cold_reservoir_slope_eV_per_ps': cold,
            'power_imbalance_fraction': abs(abs(hot) - abs(cold)) / power if power > 0 else None,
            'one_path_flux_eV_per_ps_A2': flux, 'branches': branches,
            'mean_hot_reservoir_temperature_K': hot_temperature,
            'mean_cold_reservoir_temperature_K': cold_temperature,
            'measured_reservoir_difference_K': bath_difference,
            'reservoir_conductance_W_per_m2K': conductance,
            'conductivity_W_per_mK': k,
            'parallel_conductivity_W_per_mK': k_parallel,
            'branch_slope_asymmetry_fraction': branch_asymmetry,
            'branch_symmetry_warning': bool(branch_asymmetry is not None and branch_asymmetry > 0.15),
            'conserved_energy_slope_eV_per_ps': conserved_slope,
            'mean_profile': mean_profile.tolist()}


def analyze(run):
    metadata = json.loads((run / 'metadata.json').read_text())
    energy = np.loadtxt(run / 'energy.dat')
    steps, profiles = read_profiles(run / 'temperature.profile')
    if energy.shape[1] != 9 or not np.isfinite(energy).all() or not np.isfinite(profiles).all():
        raise ValueError('The energy or spatial record is invalid.')
    result = estimate(energy, profiles, metadata['box_lengths_A'], metadata['timestep_fs'])
    blocks = []
    if len(profiles) >= 4:
        for indices in np.array_split(np.arange(len(profiles)), 4):
            end = steps[indices[-1]]
            start = steps[indices[0]] - 10000
            subset = energy[(energy[:, 0] >= start) & (energy[:, 0] <= end)]
            blocks.append(estimate(subset, profiles[indices], metadata['box_lengths_A'], metadata['timestep_fs']))
    ks = [b['conductivity_W_per_mK'] for b in blocks]
    conductances = [b['reservoir_conductance_W_per_m2K'] for b in blocks]
    conductance_se = float(np.std(conductances, ddof=1) / 2) if len(conductances) == 4 and all(g is not None for g in conductances) else None
    standard_error = float(np.std(ks, ddof=1) / 2) if len(ks) == 4 and all(k is not None for k in ks) else None
    mid = len(profiles) // 2
    half_estimates = []
    if mid > 0:
        for indices in [np.arange(mid), np.arange(mid, len(profiles))]:
            start, end = steps[indices[0]] - 10000, steps[indices[-1]]
            half_estimates.append(estimate(energy[(energy[:, 0] >= start) & (energy[:, 0] <= end)], profiles[indices], metadata['box_lengths_A'], metadata['timestep_fs']))
    halves = [part['conductivity_W_per_mK'] for part in half_estimates]
    k = result['conductivity_W_per_mK']
    branch_values = [b['conductivity_W_per_mK'] for b in result['branches']]
    relative_se = standard_error / k if standard_error is not None and k is not None and k > 0 else None
    half_change = float(abs(halves[0] - halves[1]) / np.mean(halves)) if len(halves) == 2 and all(v is not None and v > 0 for v in halves) else None
    balance_drift = result['conserved_energy_slope_eV_per_ps'] * 1000 / metadata['atoms']
    checks = {
        'complete_energy_record': bool(np.array_equal(energy[:, 0], np.arange(0, metadata['measurement'] + 1, 1000))),
        'complete_profiles': bool(np.array_equal(steps, np.arange(10000, metadata['measurement'] + 1, 10000))),
        'profile_atom_count': bool(np.allclose(profiles[:, :, 2].sum(axis=1), metadata['atoms']) and (profiles[:, :, 2] > 0).all()),
        'profile_bin_identity': bool(np.array_equal(profiles[:, :, 0], np.tile(np.arange(1, 25), (len(profiles), 1)))),
        'expected_atoms': metadata['atoms'] == expected_atom_count(metadata),
        'prepared_temperature': abs(metadata['fixed_volume_mean_temperature_K'] / 1500 - 1) <= .05,
        'prepared_pressure': abs(metadata['fixed_volume_mean_pressure_bar']) <= 2000,
        'reservoir_power_balance': result['power_imbalance_fraction'] is not None and result['power_imbalance_fraction'] < .1,
        'heat_flow_direction': result['hot_reservoir_slope_eV_per_ps'] < 0 < result['cold_reservoir_slope_eV_per_ps'],
        'energy_balance_drift': abs(balance_drift) < .001,
        'opposite_temperature_slopes': result['branches'][0]['slope_K_per_A'] < 0 < result['branches'][1]['slope_K_per_A'],
        'branch_agreement': bool(k is not None and k > 0 and all(v is not None for v in branch_values) and abs(branch_values[0] - branch_values[1]) / k < .2),
        'linear_profiles': all(b['r_squared'] > .90 for b in result['branches']),
        'block_sampling': relative_se is not None and relative_se < .15,
        'half_stability': half_change is not None and half_change < .2,
    }
    return {'kind': 'sic-transport-analysis-v1', 'scope': 'finite-cell pilot; bulk conductivity remains unverified',
            'checks': checks, 'result': result, 'block_conductivities_W_per_mK': ks,
            'block_reservoir_conductances_W_per_m2K': conductances,
            'block_reservoir_conductance_standard_error_W_per_m2K': conductance_se,
            'block_standard_error_W_per_mK': standard_error, 'relative_block_standard_error': relative_se,
            'half_conductivities_W_per_mK': halves, 'half_estimates': half_estimates,
            'relative_half_change': half_change,
            'conserved_energy_drift_meV_per_atom_ps': balance_drift}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run', type=Path)
    args = parser.parse_args()
    report = analyze(args.run)
    (args.run / 'analysis.json').write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    print(json.dumps(report, indent=2))
    raise SystemExit(0 if all(report['checks'].values()) else 1)

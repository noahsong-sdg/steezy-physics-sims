"""Export a completed transport pilot with raw traces and source hashes."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

from analyze_transport import analyze, read_profiles


def export(run):
    metadata = json.loads((run / 'metadata.json').read_text())
    report = analyze(run)
    required = ['complete_energy_record', 'complete_profiles', 'profile_atom_count',
                'profile_bin_identity', 'expected_atoms']
    if not all(report['checks'][key] for key in required):
        raise ValueError('Export requires complete records with valid atom and bin counts.')
    energy = np.loadtxt(run / 'energy.dat')
    steps, profiles = read_profiles(run / 'temperature.profile')
    files = ['input.lmp', 'config.json', 'metadata.json', 'energy.dat',
             'temperature.profile', 'prepared.data', 'measurement-initial.data', 'final.data']
    if metadata.get('vacancy') is not None:
        files += ['vacancy-perfect-lattice.data', 'vacancy-initial.data']
    hashes = {name: hashlib.sha256((run / name).read_bytes()).hexdigest() for name in files}
    time_scale = metadata['timestep_fs'] / 1000
    # Reset tallies to the first retained sample. The analysis uses slopes.
    hot = -(energy[:, 4] - energy[0, 4])
    cold = energy[:, 5] - energy[0, 5]
    # Completed v1 runs used two of 24 bins before physical width was recorded.
    width = metadata.get('reservoir_width_A', metadata['box_lengths_A'][2] / 12)
    if not np.isfinite(width) or not 0 < width <= metadata['box_lengths_A'][2] / 12 + 1e-12:
        raise ValueError('The reservoir width is outside the declared profile-fit geometry.')
    damping_commands = []
    bath_ids = []
    bath_seeds = []
    velocity_seeds = []
    for line in (run / 'input.lmp').read_text().splitlines():
        fields = line.split()
        if len(fields) >= 5 and fields[:3] == ['velocity', 'all', 'create']:
            velocity_seeds.append(int(fields[4]))
        if len(fields) >= 8 and fields[:4] in [['fix', 'hot_bath', 'hot', 'langevin'], ['fix', 'cold_bath', 'cold', 'langevin']]:
            bath_ids.append(fields[1])
            bath_seeds.append(int(fields[7]))
            damping_commands.append(float(fields[6]))
    if (bath_ids != ['hot_bath', 'cold_bath'] or not np.isfinite(damping_commands).all()
            or damping_commands[0] <= 0 or damping_commands[0] != damping_commands[1]
            or ('reservoir_damping_ps' in metadata and metadata['reservoir_damping_ps'] != damping_commands[0])):
        raise ValueError('The recorded reservoir damping does not match both executed bath commands.')
    if len(velocity_seeds) != 1 or velocity_seeds[0] != metadata['seed'] or any(seed <= 0 for seed in velocity_seeds + bath_seeds):
        raise ValueError('The executed random seeds are incomplete or disagree with the initial-seed metadata.')
    return {
        'kind': 'sic-transport-pilot-v1',
        'scope': 'Finite-cell pilot. Bulk conductivity and defect effects remain unverified.',
        'run': run.name,
        'parameters': {key: metadata[key] for key in [
            'atoms', 'transverse', 'length', 'seed', 'timestep_fs', 'half_difference',
            'equilibration', 'relaxation', 'drive', 'measurement', 'box_lengths_A',
            'potential_sha256', 'lammps_version', 'reservoir_membership',
            'fixed_volume_mean_temperature_K', 'fixed_volume_mean_pressure_bar']} | {
                'reservoir_width_A': width,
                'reservoir_damping_ps': damping_commands[0],
                'random_seeds': {'velocity': velocity_seeds[0], 'hot': bath_seeds[0], 'cold': bath_seeds[1]},
                **({'vacancy': metadata['vacancy']} if metadata.get('vacancy') is not None else {}),
                'reservoir_width_basis': 'recorded physical width' if 'reservoir_width_A' in metadata else 'legacy two-of-24-bin convention'},
        'sourceSha256': hashes,
        'analysis': report,
        'energyColumns': ['time_ps', 'hot_energy_added_eV', 'cold_energy_removed_eV',
                          'conserved_energy_change_eV'],
        'energy': np.column_stack((energy[:, 0] * time_scale, hot, cold,
                                  energy[:, 8] - energy[0, 8])).tolist(),
        'profileColumns': ['position_A', 'temperature_K'],
        'profiles': [{'endTimePs': float(step * time_scale),
                      'values': np.column_stack((profile[:, 1] * metadata['box_lengths_A'][2],
                                                 profile[:, 3])).tolist()}
                     for step, profile in zip(steps, profiles)],
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    result = export(args.run)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, separators=(',', ':'), allow_nan=False) + '\n')
    print(f'Exported {len(result["profiles"])} profiles from {args.run.name}.')

"""Compare the two declared complete 480 ps L12 seed records without a new threshold."""

import argparse
import json
import math
from pathlib import Path

from export_transport import export


def compare(runs):
    if len(runs) != 2:
        raise ValueError('Supply the reference and declared disjoint-seed repeat.')
    records = [export(run) for run in runs]
    expected = {'atoms': 864, 'transverse': 3, 'length': 12, 'timestep_fs': .075,
                'equilibration': 160000, 'relaxation': 80000, 'drive': 200000,
                'measurement': 6400000, 'half_difference': 100,
                'reservoir_damping_ps': .1}
    reference = records[0]['parameters']
    results = []
    for record, seed in zip(records, [829173, 929173], strict=True):
        p = record['parameters']
        seeds = {'velocity': seed, 'hot': seed + 1, 'cold': seed + 2}
        if (p.get('vacancy') is not None or p.get('seed') != seed or p.get('random_seeds') != seeds
                or any(p.get(key) != value for key, value in expected.items())
                or any(key not in p or p[key] != reference.get(key)
                       for key in ['potential_sha256', 'lammps_version', 'reservoir_membership'])
                or not math.isclose(p['reservoir_width_A'], p['box_lengths_A'][2] / 12,
                                    abs_tol=1e-10, rel_tol=0)):
            raise ValueError('Use the declared ordered perfect-crystal 480 ps seed records.')
        results.append({
            'run': record['run'], 'sourceSha256': record['sourceSha256'],
            'random_seeds': p['random_seeds'], 'box_lengths_A': p['box_lengths_A'],
            'fixed_volume_mean_temperature_K': p['fixed_volume_mean_temperature_K'],
            'fixed_volume_mean_pressure_bar': p['fixed_volume_mean_pressure_bar'],
            'conductivity_W_per_mK': record['analysis']['result']['conductivity_W_per_mK'],
            'checks': record['analysis']['checks'],
            'failed_local_checks': [key for key, passed in record['analysis']['checks'].items() if not passed],
        })
    a, b = [record['conductivity_W_per_mK'] for record in results]
    valid = all(value is not None and math.isfinite(value) and value > 0 for value in [a, b])
    return {'kind': 'sic-seed-comparison-v1', 'records': results,
            'symmetric_relative_difference': abs(a - b) / ((a + b) / 2) if valid else None,
            'scope': 'Two trajectories; no agreement threshold, independence claim, or material qualification.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runs', nargs=2, type=Path, metavar='RUN')
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    report = compare(args.runs)
    args.output.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    print(json.dumps(report, indent=2))

"""Compare the declared complete perfect and single-carbon-vacancy finite cells."""

import argparse
import json
import math
from pathlib import Path

from export_transport import export


def compare(runs):
    if len(runs) != 2:
        raise ValueError('Supply the perfect reference followed by the vacancy record.')
    records = [export(run) for run in runs]
    expected = {'transverse': 3, 'length': 12, 'timestep_fs': .075,
                'equilibration': 160000, 'relaxation': 80000, 'drive': 200000,
                'measurement': 25600000, 'half_difference': 100,
                'reservoir_damping_ps': .1, 'seed': 829173,
                'random_seeds': {'velocity': 829173, 'hot': 829174, 'cold': 829175}}
    reference = records[0]['parameters']
    results = []
    for index, record in enumerate(records):
        p = record['parameters']
        if (any(p.get(key) != value for key, value in expected.items())
                or p.get('atoms') != 864 - index
                or any(key not in p or p[key] != reference.get(key)
                       for key in ['potential_sha256', 'lammps_version', 'reservoir_membership'])
                or not math.isclose(p['reservoir_width_A'], p['box_lengths_A'][2] / 12,
                                    abs_tol=1e-10, rel_tol=0)):
            raise ValueError('Use the declared ordered 1920 ps reference and vacancy settings.')
        vacancy = p.get('vacancy')
        if index == 0:
            if vacancy is not None:
                raise ValueError('The reference must contain no vacancy.')
        elif (not isinstance(vacancy, dict) or vacancy.get('species') != 'C'
              or vacancy.get('count') != 1 or vacancy.get('original_lattice_sites') != 864
              or vacancy.get('fraction_of_original_sites') != 1 / 864
              or vacancy.get('selection') != 'carbon nearest the first periodic heat-path midpoint'
              or vacancy.get('identity_basis') != 'initial perfect lattice before atom-ID compaction'
              or type(vacancy.get('removed_atom_id')) is not int
              or not 1 <= vacancy['removed_atom_id'] <= 864
              or not isinstance(vacancy.get('initial_position_A'), list)
              or len(vacancy['initial_position_A']) != 3
              or not all(isinstance(x, (int, float)) and math.isfinite(x)
                         for x in vacancy['initial_position_A'])
              or not all(key in record['sourceSha256'] for key in
                         ['vacancy-perfect-lattice.data', 'vacancy-initial.data'])):
            raise ValueError('The vacancy must retain its declared site identity and creation structures.')
        analysis = record['analysis']
        results.append({'run': record['run'], 'sourceSha256': record['sourceSha256'],
                        'atoms': p['atoms'], 'vacancy': vacancy,
                        'box_lengths_A': p['box_lengths_A'], 'reservoir_width_A': p['reservoir_width_A'],
                        'fixed_volume_mean_temperature_K': p['fixed_volume_mean_temperature_K'],
                        'fixed_volume_mean_pressure_bar': p['fixed_volume_mean_pressure_bar'],
                        'result': analysis['result'],
                        'block_conductivities_W_per_mK': analysis['block_conductivities_W_per_mK'],
                        'relative_block_standard_error': analysis['relative_block_standard_error'],
                        'half_conductivities_W_per_mK': analysis['half_conductivities_W_per_mK'],
                        'relative_half_change': analysis['relative_half_change'],
                        'checks': analysis['checks'],
                        'failed_local_checks': [key for key, passed in analysis['checks'].items() if not passed]})
    perfect, defective = [record['result']['conductivity_W_per_mK'] for record in results]
    valid = all(value is not None and math.isfinite(value) and value > 0 for value in [perfect, defective])
    return {'kind': 'sic-vacancy-transport-comparison-v1', 'records': results,
            'defective_to_perfect_ratio': defective / perfect if valid else None,
            'relative_change': defective / perfect - 1 if valid else None,
            'scope': 'One finite-cell comparison with separate equilibrium volumes; no effect threshold, significance, bulk-material validation, or irradiation-dose mapping.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runs', nargs=2, type=Path, metavar='RUN')
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    report = compare(args.runs)
    args.output.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    print(json.dumps(report, indent=2))

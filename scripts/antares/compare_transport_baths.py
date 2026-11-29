"""Recalculate a declared matched-duration reference, damping, and gradient screen."""

import argparse
import json
import math
from pathlib import Path

from export_transport import export


def compare(runs, measurement_steps=6400000):
    if type(measurement_steps) is not int or measurement_steps not in (6400000, 25600000):
        raise ValueError('Select the declared 480 ps or 1920 ps study.')
    records = [export(run) for run in runs]
    if len(records) != 3:
        raise ValueError('Supply the reference, damping control, and gradient control.')
    reference = records[0]['parameters']
    same = ['atoms', 'transverse', 'length', 'seed', 'random_seeds', 'timestep_fs',
            'equilibration', 'relaxation', 'drive', 'measurement', 'box_lengths_A',
            'potential_sha256', 'lammps_version', 'reservoir_membership']
    expected = {'transverse': 3, 'length': 12, 'seed': 829173, 'timestep_fs': .075,
                'equilibration': 160000, 'relaxation': 80000, 'drive': 200000,
                'measurement': measurement_steps}
    if any(reference.get(key) != value for key, value in expected.items()):
        raise ValueError('Use the declared L12 reference settings and selected measurement duration.')
    results = []
    reference_k = records[0]['analysis']['result']['conductivity_W_per_mK']
    for record, damping, difference in zip(records, [.1, .2, .1], [100., 100., 50.], strict=True):
        p = record['parameters']
        if (p.get('vacancy') is not None or any(key not in p or p[key] != reference[key] for key in same)
                or p.get('reservoir_damping_ps') != damping or p.get('half_difference') != difference
                or not math.isclose(p.get('reservoir_width_A', 0), 4.424484495483921, abs_tol=1e-10, rel_tol=0)):
            raise ValueError('Use matched perfect-crystal records in reference/damping/gradient order.')
        analysis = record['analysis']
        result = analysis['result']
        k = result['conductivity_W_per_mK']
        valid = all(v is not None and math.isfinite(v) and v > 0 for v in [k, reference_k])
        relative = abs(k - reference_k) / ((k + reference_k) / 2) if valid else None
        failed = [key for key, value in analysis['checks'].items() if not value]
        results.append({
            'run': record['run'], 'sourceSha256': record['sourceSha256'],
            'conductivity_W_per_mK': k, 'symmetric_relative_difference': relative,
            'failed_local_checks': failed,
            'measured_reservoir_difference_K': result['measured_reservoir_difference_K'],
            'reservoir_slopes_eV_per_ps': [result['hot_reservoir_slope_eV_per_ps'], result['cold_reservoir_slope_eV_per_ps']],
            'interior_slopes_K_per_A': [branch['slope_K_per_A'] for branch in result['branches']],
            'passed': not failed and relative is not None and relative < .1,
        })
    return {'kind': 'sic-bath-sensitivity-check-v1', 'symmetric_difference_limit': .1,
            'measurement_steps': measurement_steps, 'measurement_ps': measurement_steps * .075 / 1000,
            'scope': 'Initial finite-cell sensitivity screen; not statistical equivalence or material validation.',
            'records': results, 'passed': all(record['passed'] for record in results)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runs', nargs=3, type=Path, metavar='RUN')
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--measurement-steps', type=int, choices=[6400000, 25600000], default=6400000)
    args = parser.parse_args()
    report = compare(args.runs, args.measurement_steps)
    args.output.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    print(json.dumps(report, indent=2))
    raise SystemExit(0 if report['passed'] else 1)

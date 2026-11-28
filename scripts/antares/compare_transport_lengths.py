"""Test the declared L12/L24 inverse-length model against the reserved L48 run."""

import argparse
import json
import math
from pathlib import Path

from export_transport import export


def extrapolate(lengths_A, conductivities):
    """Fit the first two points only. The third point tests the prediction."""
    if (len(lengths_A) != 3 or len(conductivities) != 3
            or not all(math.isfinite(v) and v > 0 for v in lengths_A + conductivities)
            or not lengths_A[0] < lengths_A[1] < lengths_A[2]):
        raise ValueError('Use three increasing positive lengths and positive finite conductivities.')
    x = [1 / length for length in lengths_A]
    y = [1 / value for value in conductivities]
    slope = (y[1] - y[0]) / (x[1] - x[0])
    intercept = y[0] - slope * x[0]
    prediction_inverse = intercept + slope * x[2]
    eligible = intercept > 0 and prediction_inverse > 0
    prediction = 1 / prediction_inverse if eligible else None
    error = abs(prediction / conductivities[2] - 1) if eligible else None
    return {
        'inverse_conductivity_intercept_mK_per_W': intercept,
        'slope_A_mK_per_W': slope,
        'positive_intercept': intercept > 0,
        'extrapolated_conductivity_W_per_mK': 1 / intercept if intercept > 0 else None,
        'reserved_prediction_W_per_mK': prediction,
        'reserved_relative_error': error,
        'prediction_limit': .1,
        'prediction_check_passed': eligible and error < .1,
    }


def compare(runs):
    records = [export(run) for run in runs]
    reference = records[0]['parameters']
    same = ['transverse', 'seed', 'random_seeds', 'timestep_fs', 'half_difference',
            'equilibration', 'relaxation', 'drive', 'measurement', 'potential_sha256',
            'lammps_version', 'reservoir_membership', 'reservoir_damping_ps']
    for length, record in zip([12, 24, 48], records, strict=True):
        p = record['parameters']
        if p.get('vacancy') is not None:
            raise ValueError('The declared perfect-crystal length comparison cannot include a vacancy record.')
        if not all(key in p for key in same + ['length', 'reservoir_width_A']):
            raise ValueError('The transport settings are incomplete; regenerate the record from raw files.')
        if p['length'] != length or any(p[key] != reference[key] for key in same):
            raise ValueError('The ordered L12/L24/L48 records must use matching transport settings.')
        if not math.isclose(p['reservoir_width_A'], reference['reservoir_width_A'], rel_tol=0, abs_tol=1e-10):
            raise ValueError('Use matching physical reservoir widths for the length comparison.')
        if not all(record['analysis']['checks'].values()):
            raise ValueError(f'{record["run"]} retains failed local screens; do not extrapolate.')
    lengths = [record['parameters']['box_lengths_A'][2] for record in records]
    values = [record['analysis']['result']['conductivity_W_per_mK'] for record in records]
    return {
        'kind': 'sic-length-prediction-check-v1',
        'scope': 'Finite-cell model check; independent material validation and defect transport remain separate.',
        'runs': [record['run'] for record in records],
        'sourceSha256': [record['sourceSha256'] for record in records],
        'lengths_A': lengths,
        'conductivities_W_per_mK': values,
        'fit_runs': [record['run'] for record in records[:2]],
        'reserved_run': records[2]['run'],
        'prediction': extrapolate(lengths, values),
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runs', nargs=3, type=Path, metavar='RUN')
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    result = compare(args.runs)
    args.output.write_text(json.dumps(result, indent=2, allow_nan=False) + '\n')
    print(json.dumps(result['prediction'], indent=2))
    raise SystemExit(0 if result['prediction']['prediction_check_passed'] else 1)

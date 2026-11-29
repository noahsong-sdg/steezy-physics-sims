"""Measure interior-fit sensitivity without changing the declared transport estimator."""

import argparse
import json
from pathlib import Path

import numpy as np

from analyze_transport import CONVERSION, line_fit
from export_transport import export


def inspect(record):
    profile = np.asarray(record['analysis']['result']['mean_profile'])
    flux = record['analysis']['result']['one_path_flux_eV_per_ps_A2']
    length = record['parameters']['box_lengths_A'][2]
    original = record['analysis']['result']['conductivity_W_per_mK']
    regions = []
    for trim in range(3):
        branches = []
        for start, stop in [(3 + trim, 11 - trim), (15 + trim, 23 - trim)]:
            indices = np.arange(start, stop)
            slope, r2 = line_fit(profile[indices, 1] * length, profile[indices, 3])
            branches.append({
                'zero_based_indices': indices.tolist(),
                'slope_K_per_A': slope,
                'r_squared': r2,
                'conductivity_W_per_mK': flux * CONVERSION / abs(slope) if abs(slope) > 1e-12 else None,
            })
        values = [b['conductivity_W_per_mK'] for b in branches]
        mean = float(np.mean(values)) if all(v is not None for v in values) else None
        regions.append({
            'bins_removed_per_end': trim,
            'branches': branches,
            'mean_conductivity_W_per_mK': mean,
            'relative_change_from_original': mean / original - 1 if mean is not None and original > 0 else None,
        })
    return {
        'run': record['run'],
        'sourceSha256': record['sourceSha256'],
        'original_checks': record['analysis']['checks'],
        'regions': regions,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runs', nargs='+', type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    report = {
        'kind': 'sic-interior-fit-sensitivity-v1',
        'scope': 'Estimator diagnostic only. Original checks and reserved prediction remain unchanged.',
        'records': [inspect(export(run)) for run in args.runs],
    }
    args.output.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    for record in report['records']:
        print(record['run'], [(r['bins_removed_per_end'], r['mean_conductivity_W_per_mK'],
                              r['relative_change_from_original']) for r in record['regions']])

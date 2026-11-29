"""Retain a local Figure 2 reading with explicit pixel-coordinate uncertainty."""

import argparse
import hashlib
from itertools import product
import json
from pathlib import Path


def axis_value(pixel, anchors, values):
    return values[0] + (pixel - anchors[0]) * (values[1] - values[0]) / (anchors[1] - anchors[0])


def interpolate(points, temperature_C):
    (t0, k0), (t1, k1) = points
    if not t0 <= temperature_C <= t1 or t0 == t1:
        raise ValueError('The selected points must bracket the requested temperature.')
    return k0 + (k1 - k0) * (temperature_C - t0) / (t1 - t0)


def digitize(spec):
    tx, ky = spec['temperature_axis'], spec['conductivity_axis']
    target_C = spec['target_temperature_K'] - 273.15
    bounds = spec['marker_center_bounds_px']

    def points(axes, pixels):
        return [[axis_value(pixels[i * 2], axes[:2], tx['values_C']),
                 axis_value(pixels[i * 2 + 1], axes[2:], ky['values_W_per_mK'])] for i in range(2)]

    anchors = tx['pixels'] + ky['pixels']
    centers = [(b[key][0] + b[key][1]) / 2 for b in bounds for key in ['x', 'y']]
    nominal_points = points(anchors, centers)
    error = spec['axis_reading_tolerance_px']
    possibilities = [[a - error, a + error] for a in anchors] + [b[key] for b in bounds for key in ['x', 'y']]
    estimates = [interpolate(points(values[:4], values[4:]), target_C) for values in product(*possibilities)]
    return {
        'kind': 'goela-figure2-reading-v1', 'source': spec,
        'scope': 'Polycrystalline CVD beta-SiC context; not a perfect-crystal or finite-cell validation target.',
        'selected_points_C_W_per_mK': nominal_points,
        'temperature_K': spec['target_temperature_K'], 'temperature_C': target_C,
        'interpolated_conductivity_W_per_mK': interpolate(nominal_points, target_C),
        'pixel_reading_envelope_W_per_mK': [min(estimates), max(estimates)],
        'uncertainty_scope': 'Envelope over selected pixel bounds and axis-reading tolerances. It excludes experimental and interpolation-model uncertainty.',
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_pdf', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    spec = json.loads(Path(__file__).with_name('goela-figure2-pixels.json').read_text())
    if hashlib.sha256(args.source_pdf.read_bytes()).hexdigest() != spec['source_sha256']:
        parser.error('The PDF does not match the retained source hash.')
    result = digitize(spec)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2, allow_nan=False) + '\n')
    print(json.dumps(result, indent=2))

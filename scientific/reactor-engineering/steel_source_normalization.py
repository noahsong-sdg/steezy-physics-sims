"""Validate single-source normalization diagnostics and direct scale removal."""
import math
import numpy as np


def norm_records(log, first=11, last=80):
    records = {}
    for line in log.splitlines():
        line = line.strip()
        if not line.startswith('NORM_DIAG,'):
            continue
        parts = line.split(',')
        if len(parts) != 6:
            raise ValueError('Invalid normalization diagnostic schema.')
        batch, region, hits = int(parts[1]), int(parts[3]), int(parts[5])
        factor, volume = float(parts[2]), float(parts[4])
        if batch in records or not first <= batch <= last or min(region, hits) < 0:
            raise ValueError('Duplicate or invalid single-source diagnostic identity.')
        if not all(math.isfinite(x) and x > 0 for x in (factor, volume)) or volume > 1:
            raise ValueError('Require positive finite normalization and fractional volume.')
        records[batch] = dict(batch=batch, factor=factor, region=region, volume=volume, hits=hits)
    if set(records) != set(range(first, last+1)):
        raise ValueError('Missing normalization batches.')
    ordered = [records[b] for b in range(first, last+1)]
    if len({r['region'] for r in ordered}) != 1:
        raise ValueError('External-source region identity changed.')
    return ordered


def unscaled_iterations(spectra, factors):
    spectra, factors = np.asarray(spectra, dtype=float), np.asarray(factors, dtype=float)
    if spectra.ndim != 3 or min(spectra.shape) < 1 or factors.shape != (len(spectra),):
        raise ValueError('Require iteration/detector/group spectra and matching factors.')
    if not np.all(np.isfinite(spectra)) or np.any(spectra < 0):
        raise ValueError('Require finite nonnegative spectra.')
    if not np.all(np.isfinite(factors)) or np.any(factors <= 0):
        raise ValueError('Require positive finite factors.')
    result = spectra / factors[:, None, None]
    if not np.all(np.isfinite(result)):
        raise ValueError('Nonfinite unscaled spectrum.')
    return result

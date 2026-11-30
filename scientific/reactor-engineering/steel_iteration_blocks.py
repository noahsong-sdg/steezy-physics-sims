"""Recover disjoint source-iteration means from cumulative tally sums."""
import numpy as np


def block_means(cumulative_sums, realizations):
    sums = np.asarray(cumulative_sums, dtype=float)
    counts = np.asarray(realizations)
    if sums.ndim != 3 or min(sums.shape) < 1 or counts.shape != (len(sums),):
        raise ValueError('Require snapshot/detector/group sums and matching counts.')
    if counts.dtype.kind not in 'iu' or np.any(counts <= 0) or np.any(counts[1:] <= counts[:-1]):
        raise ValueError('Require positive increasing integer realization counts.')
    if not np.all(np.isfinite(sums)) or np.any(sums < 0):
        raise ValueError('Require finite nonnegative cumulative sums.')
    increments = np.diff(sums, axis=0, prepend=np.zeros_like(sums[:1]))
    if np.any(increments < 0):
        raise ValueError('Cumulative nonnegative tally sums must not decrease.')
    lengths = np.r_[counts[0], counts[1:]-counts[:-1]]
    return increments / lengths[:, None, None], lengths

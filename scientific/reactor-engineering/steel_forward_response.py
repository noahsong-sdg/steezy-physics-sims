"""Compute detector-specific response normalization for a multigroup surrogate."""
import numpy as np


def normalized_sources(flux, responses):
    """Return equal-response adjoint density coefficients and denominators."""
    flux, responses = np.asarray(flux, dtype=float), np.asarray(responses, dtype=float)
    if flux.ndim != 2 or responses.ndim != 2 or min(*flux.shape, *responses.shape) < 1:
        raise ValueError('Require nonempty detector/group and foil/group arrays.')
    if flux.shape[1] != responses.shape[1]:
        raise ValueError('Response and flux groups differ.')
    if any(not np.all(np.isfinite(a)) or np.any(a < 0) for a in (flux, responses)):
        raise ValueError('Require finite nonnegative flux and response.')
    denominators = flux @ responses.T
    if not np.all(np.isfinite(denominators)) or np.any(denominators <= 0):
        raise ValueError('Every detector response must be finite and positive.')
    coefficients = (1 / denominators) @ responses
    if not np.all(np.isfinite(coefficients)):
        raise ValueError('Nonfinite source coefficient.')
    return coefficients, denominators


def refinement_checks(first, second, limit=.1):
    first, second = np.asarray(first, dtype=float), np.asarray(second, dtype=float)
    if first.shape != second.shape or first.ndim != 2 or first.size == 0:
        raise ValueError('Response shapes differ or are empty.')
    if not np.isfinite(limit) or limit <= 0:
        raise ValueError('Require a positive finite refinement limit.')
    if any(not np.all(np.isfinite(a)) or np.any(a <= 0) for a in (first, second)):
        raise ValueError('Require positive finite response denominators.')
    differences = np.abs(first-second)/second
    return dict(relativeDifferences=differences.tolist(), maximumRelativeDifference=float(differences.max()),
                limit=limit, passed=bool(np.all(differences <= limit)))

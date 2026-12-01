"""Serialize detector-specific importance coefficients without changing their ratios."""
import numpy as np
import openmc


def detector_sources(cells, edges, coefficients):
    """Use one common scale for all source densities."""
    cells = list(cells)
    edges = np.asarray(edges, dtype=float)
    coefficients = np.asarray(coefficients, dtype=float)
    if edges.ndim != 1 or len(edges) < 2 or not np.all(np.isfinite(edges)):
        raise ValueError('Require finite energy edges.')
    if edges[0] < 0 or np.any(np.diff(edges) <= 0):
        raise ValueError('Require increasing nonnegative energy edges.')
    if not cells or len({cell.id for cell in cells}) != len(cells):
        raise ValueError('Require distinct detector cells.')
    if coefficients.shape != (len(cells), len(edges)-1):
        raise ValueError('Detector and energy dimensions must match.')
    if not np.all(np.isfinite(coefficients)) or np.any(coefficients < 0):
        raise ValueError('Require finite nonnegative coefficients.')
    totals = coefficients.sum(axis=1)
    if not np.all(np.isfinite(totals)) or np.any(totals <= 0):
        raise ValueError('Each detector must have a positive finite source.')
    common_scale = totals.max()
    sources = [
        openmc.IndependentSource(
            space=openmc.stats.Box((-50, -4.3, -50), (50, 130.76, 50)),
            angle=openmc.stats.Isotropic(),
            energy=openmc.stats.Discrete((edges[:-1]+edges[1:])/2, row/total),
            strength=float(total/common_scale), constraints={'domains': [cell]})
        for cell, row, total in zip(cells, coefficients, totals)]
    return sources, float(common_scale)

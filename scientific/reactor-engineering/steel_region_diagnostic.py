"""Check paired forward and adjoint detector diagnostics without transport changes."""
import math


def audit_rows(log, bins=5, groups=70):
    phases = {'forward': {}, 'adjoint': {}}
    for line in log.splitlines():
        line = line.strip()
        if not line.startswith('FWCADIS_DIAG,'):
            continue
        parts = line.split(',')
        if len(parts) != 11 or parts[1] not in phases:
            raise ValueError('Invalid diagnostic schema')
        _, phase, *fields = parts
        sr, group, tally, cell, hits, batches, small = map(int, fields[:7])
        flux = float(fields[7])
        if min(sr, group, cell, hits, batches) < 0 or tally != 1:
            raise ValueError('Invalid diagnostic identity or counter')
        if cell >= bins or group >= groups or small not in (0, 1):
            raise ValueError('Invalid detector, group, or flag')
        if not math.isfinite(flux) or flux < 0 or fields[8] not in ('true', 'false'):
            raise ValueError('Invalid flux or cutoff flag')
        key = (sr, group, tally, cell)
        if key in phases[phase]:
            raise ValueError('Duplicate diagnostic key')
        phases[phase][key] = (hits, batches, small, flux, fields[8] == 'true')
    forward, adjoint = phases['forward'], phases['adjoint']
    if not forward or forward.keys() != adjoint.keys():
        raise ValueError('Missing phase or unmatched keys')
    if {key[3] for key in forward} != set(range(bins)):
        raise ValueError('Missing detector bin')
    regions = {(sr, tally, cell) for sr, _, tally, cell in forward}
    for sr, tally, cell in regions:
        if {g for s, g, t, c in forward if (s, t, c) == (sr, tally, cell)} != set(range(groups)):
            raise ValueError('Incomplete region energy groups')
    result = []
    for cell in range(bins):
        selected = [key for key in forward if key[3] == cell]
        rates, removed, eligible = [], 0, 0
        for key in selected:
            hits, batches, small, _, _ = forward[key]
            ah, ab, retained, _, cutoff = adjoint[key]
            if batches != 20 or small != int(hits / batches < 1.5):
                raise ValueError('Forward threshold mismatch')
            if ah != 0 or ab != 0 or retained != small:
                raise ValueError('Adjoint reset or retained flag mismatch')
            rates.append(hits / batches)
            removed += small
            eligible += int(not small and cutoff)
        result.append(dict(detectorBin=cell, regionGroups=len(selected),
                           minHitsPerBatch=min(rates), maxHitsPerBatch=max(rates),
                           smallRegionGroups=removed, eligibleRegionGroups=eligible))
    return dict(rows=len(forward) + len(adjoint), detectors=result)

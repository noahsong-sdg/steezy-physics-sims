"""Verify the native stages of selected signed detector flux estimates."""
import math


def close(observed, expected):
    if not math.isclose(observed, expected, rel_tol=1e-12, abs_tol=1e-24):
        raise ValueError('Native stage arithmetic differs from the declared formula.')


def audit_stages(log, expected_scores):
    added, final = {}, {}
    for line in log.splitlines():
        parts = line.strip().split(',')
        if parts[0] not in ('NEG_ADD', 'NEG_FINAL'):
            continue
        is_add = parts[0] == 'NEG_ADD'
        if len(parts) != (14 if is_add else 8):
            raise ValueError('Invalid stage schema.')
        batch, region, group = map(int, parts[1:4])
        if batch not in expected_scores or region < 0 or group != 0:
            raise ValueError('Unexpected stage identity.')
        key = (batch, region)
        target = added if is_add else final
        if key in target:
            raise ValueError('Duplicate stage key.')
        values = list(map(float, parts[4:12] if is_add else parts[4:8]))
        if not all(map(math.isfinite, values)):
            raise ValueError('Nonfinite stage value.')
        if is_add:
            if parts[12] not in ('true', 'false') or parts[13] not in ('hit','old','source','untouched'):
                raise ValueError('Invalid stabilization flag or source branch.')
            target[key] = (*values, parts[12]=='true', parts[13])
        else:
            target[key] = values
    if not added or added.keys() != final.keys():
        raise ValueError('Missing paired stages.')
    result = []
    regions = None
    for batch, expected_score in expected_scores.items():
        keys = [k for k in added if k[0] == batch]
        ids = {k[1] for k in keys}
        if len(ids) != 2 or (regions is not None and ids != regions):
            raise ValueError('Missing or changed target regions.')
        regions = ids
        for key in keys:
            delta, source, sigma_t, volume, after, sigma_s, old, rho, stabilization, mode = added[key]
            flux, tally_volume, normalization, score = final[key]
            if sigma_t <= 0 or volume < 0 or tally_volume <= 0 or normalization <= 0 or rho < 0:
                raise ValueError('Invalid material, volume, or normalization.')
            if mode == 'hit':
                if volume <= 0:raise ValueError('Hit region requires positive volume.')
                expected = delta/(sigma_t*volume)+source
            else:
                expected = {'old':old, 'source':source, 'untouched':delta}[mode]
            close(after, expected)
            factor = rho*sigma_s/sigma_t
            expected_flux = (after-factor*old)/(1-factor) if stabilization and sigma_s < 0 else after
            close(flux, expected_flux)
            close(score, flux*tally_volume*normalization)
            cause = 'no-negative-final'
            if flux < 0:
                cause = ('stabilization' if after >= 0 else
                         'negative-flat-source' if source < 0 else 'transport-correction-exceeds-flat-source')
            result.append(dict(batch=batch,region=key[1],branch=mode,delta=delta,flatSource=source,
                               afterSource=after,finalFlux=flux,score=score,sigmaT=sigma_t,sigmaS=sigma_s,
                               stabilizationApplied=bool(stabilization and sigma_s < 0),classification=cause))
        close(math.fsum(final[k][3] for k in keys),expected_score)
    return result

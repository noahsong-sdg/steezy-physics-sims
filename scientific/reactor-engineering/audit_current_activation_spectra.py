"""Check current target spectra, direct responses, and retained identities."""
import json
from pathlib import Path
import sys
import numpy as np
from current_activation_spectra import verify, sha, SCORES, PARENT


def collapse(mean, error, volume):
    mean, error, volume = map(np.asarray, (mean, error, volume))
    if mean.shape != error.shape or mean.shape[:2] != volume.shape or mean.shape[1] % 2:
        raise ValueError('Require paired fine depth cells and matching fields.')
    shape = (mean.shape[0], mean.shape[1]//2, 2, mean.shape[2])
    weighted = volume[..., None]
    denominator = volume.reshape(volume.shape[0], -1, 2).sum(axis=2)[..., None]
    # Fine cells share histories; sum errors without an independence assumption.
    return ((mean*weighted).reshape(shape).sum(axis=2)/denominator,
        (error*weighted).reshape(shape).sum(axis=2)/denominator)


def comparison(a, ea, b, eb, independent):
    a, ea, b, eb = map(np.asarray, (a, ea, b, eb))
    if any(x.shape != a.shape or not np.isfinite(x).all() or np.any(x < 0) for x in (a, ea, b, eb)):
        raise ValueError('Invalid comparison fields.')
    error = np.hypot(ea, eb) if independent else ea+eb
    scale = np.maximum(a, b)
    delta = np.abs(a-b)
    allowed = .05*scale+5*error
    return dict(passed=bool(np.all(delta <= allowed)), failedCount=int(np.count_nonzero(delta > allowed)),
        maximumRelativeDifference=float(np.max(delta/np.maximum(scale, 1e-300))))


def audit(folder):
    folder = Path(folder).resolve()
    campaign = json.loads((folder/'campaign.json').read_text())
    expected = {(b, d, e, s) for b in ('copper', 'stainless316') for d, e in ((8, 1), (16, 2)) for s in (101, 202)}
    actual = {(r['backing'], r['depth'], r['energyRefinement'], r['seed']) for r in campaign['runs']}
    if not campaign['complete'] or len(campaign['runs']) != 8 or actual != expected:
        raise ValueError('Require every declared independent run.')
    if campaign['qualified'] is not False or campaign['appIntegrationAllowed'] is not False:
        raise ValueError('Sampling cannot establish physical admission.')
    verify(campaign['dependencies'])
    records, checks, identities = {}, [], {str(folder/'campaign.json'): sha(folder/'campaign.json'), str(Path(__file__).resolve()): sha(__file__)}
    for row in campaign['runs']:
        path = Path(row['result'])
        if sha(path) != row['resultSHA256']:
            raise ValueError('Changed retained spectrum.')
        result = json.loads(path.read_text())
        verify(result['inputSHA256']); verify(result['parentSHA256'])
        snapshot_path = PARENT/f"{row['backing']}-source.json"
        snapshot = json.loads(snapshot_path.read_text())
        copied_source = json.loads((path.parent/'source.json').read_text())
        assembly = json.loads((path.parent/'assembly-input.json').read_text())
        if copied_source != snapshot or assembly['sourceSHA256'] != sha(snapshot_path):
            raise ValueError('The sampled source differs from the delivered assembly source.')
        if sha(path.parent/'statepoint.20.h5') != result['statepointSHA256']:
            raise ValueError('Changed raw statepoint.')
        identities[str(path)] = sha(path)
        key = (row['backing'], row['depth'], row['energyRefinement'], row['seed'])
        if key != tuple(result[k] for k in ('backing', 'depth', 'energyRefinement', 'seed')):
            raise ValueError('Stale run identity.')
        volume, flux, flux_se, direct, error = [np.asarray(result[k]) for k in ('volumesCM3', 'flux', 'fluxSE', 'direct', 'directSE')]
        ng = len(result['energyEdgesEV'])-1
        shape = (2, 2*row['depth'], ng)
        if flux.shape != shape or flux_se.shape != shape or direct.shape != (*shape[:2], 4) or error.shape != direct.shape:
            raise ValueError('Invalid region or group dimensions.')
        if any(not np.isfinite(x).all() or np.any(x < 0) for x in (volume, flux, flux_se, direct, error)) or np.any(volume <= 0):
            raise ValueError('Invalid flux, error, or volume.')
        r, z = np.asarray(result['rEdgesCM']), np.asarray(result['zEdgesCM'])
        expected_volume = np.pi*np.diff(r*r)[:, None]*np.diff(z)[None, :]
        if not np.allclose(volume, expected_volume, rtol=1e-12, atol=0):
            raise ValueError('The tally volume is not cylindrical.')
        integral = (flux*volume[..., None]).sum(axis=(0, 1))/result['neutronRateS']
        closure = bool(np.allclose(integral, result['spectrumIntegralPerSource'], rtol=1e-8, atol=1e-20))
        if closure != result['integralPassed'] or not np.array_equal(flux == 0, result['emptyBins']):
            raise ValueError('Incorrect integral or empty-bin record.')
        coverage = np.asarray(result['coveragePerSource'])
        outside = float((coverage[0]+coverage[2])/coverage.sum())
        if outside != result['sampledOutsideFraction']:
            raise ValueError('Incorrect energy coverage record.')
        rse = error/np.maximum(direct, 1e-300)
        unresolved = (direct == 0)
        precision = bool(np.all(rse[..., 0] < .05) and np.all(rse[..., 1:] < .10) and not np.any(unresolved))
        check = dict(backing=row['backing'], depth=row['depth'], seed=row['seed'], integralPassed=closure,
            sampledOutsideFraction=outside, energyRangePassed=outside < 1e-6,
            maximumFluxRelativeSE=float(rse[..., 0].max()), maximumReactionRelativeSE=float(rse[..., 1:].max()),
            unresolvedDirectBins=int(unresolved.sum()), precisionPassed=precision,
            emptySpectrumBins=int(np.count_nonzero(flux == 0)),
            footprintTotalFluxRange=[float(direct[0, :, 0].min()), float(direct[0, :, 0].max())],
            annulusTotalFluxRange=[float(direct[1, :, 0].min()), float(direct[1, :, 0].max())])
        checks.append(check); records[key] = result
    comparisons = []
    for backing in ('copper', 'stainless316'):
        means = []
        for depth, refinement in ((8, 1), (16, 2)):
            a, b = [records[backing, depth, refinement, seed] for seed in (101, 202)]
            ma, mb, ea, eb = [np.asarray(x[k]) for x, k in ((a, 'direct'), (b, 'direct'), (a, 'directSE'), (b, 'directSE'))]
            comparisons.append(dict(backing=backing, kind='independent seeds', depth=depth,
                **comparison(ma, ea, mb, eb, True)))
            means.append(((ma+mb)/2, np.hypot(ea, eb)/2, np.asarray(a['volumesCM3'])))
        coarse, coarse_se, _ = means[0]
        fine, fine_se = collapse(*means[1])
        comparisons.append(dict(backing=backing, kind='joint depth and energy refinement',
            **comparison(coarse, coarse_se, fine, fine_se, False)))
    passed = all(c['integralPassed'] and c['energyRangePassed'] and c['precisionPassed'] for c in checks) and all(c['passed'] for c in comparisons)
    return dict(status='DIAGNOSTIC_PASS_SPECTRUM_LIMIT' if passed else 'DIAGNOSTIC_LIMIT',
        qualified=False, appIntegrationAllowed=False, scores=SCORES, runs=checks, comparisons=comparisons,
        limits=['Empty sampled groups are not physical zeros.', 'Direct reaction agreement does not establish energy-fold convergence.',
            'Complete reachable production paths and delayed-energy deposition remain open.'], sha256=identities)


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    result = audit(folder)
    with (folder/'audit.json').open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(json.dumps({k: result[k] for k in ('status', 'runs', 'comparisons')}, indent=2))

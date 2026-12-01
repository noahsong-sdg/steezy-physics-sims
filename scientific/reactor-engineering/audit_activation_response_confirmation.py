"""Recompute independent response, precision, source, and control gates."""
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import numpy as np
import openmc
from activation_response_closure import ROOT, PARENT, verify, sha
from audit_current_activation_spectra import collapse, comparison
from audit_stratified_activation import source_check
from stratified_activation_spectra import EDGES


def verify_statepoint_identity(state, result):
    if state.n_realizations != result['batches'] or state.current_batch != result['batches'] or state.n_particles != result['particlesPerBatch'] or state.seed != result['seed']:
        raise ValueError('The raw statepoint does not match its declared history identity.')


def verify_history(campaign):
    if 'historicalSources' not in campaign:
        return
    baseline = json.loads(Path(campaign['baseCampaign']).read_text())
    for original, snapshot in campaign['historicalSources'].items():
        if baseline['dependencies'].get(original) != snapshot['sha256'] or sha(snapshot['path']) != snapshot['sha256']:
            raise ValueError('The historical source mapping does not match its frozen receipt.')
    verify({p: h for p, h in baseline['dependencies'].items() if p not in campaign['historicalSources']})


def audit(folder):
    folder = Path(folder).resolve()
    campaign = json.loads((folder/'campaign.json').read_text())
    expected = {(b, d, s, 'windows') for b in ('copper', 'stainless316') for d in (16, 32) for s in (505, 606)}
    expected |= {(b, 16, s, 'analogue') for b in ('copper', 'stainless316') for s in (505, 606)}
    actual = {(r['backing'], r['depth'], r['seed'], r['mode']) for r in campaign['runs']}
    if not campaign['complete'] or len(campaign['runs']) != 12 or actual != expected:
        raise ValueError('Require all declared independent cases.')
    verify(campaign['dependencies'])
    verify_history(campaign)
    records, checks = {}, []
    identities = {str(folder/'campaign.json'): sha(folder/'campaign.json'), str(Path(__file__).resolve()): sha(__file__)}
    for row in campaign['runs']:
        path = Path(row['path'])
        if sha(path) != row['sha256']:
            raise ValueError('Changed response record.')
        result = json.loads(path.read_text())
        if result['qualified'] is not False or result['appIntegrationAllowed'] is not False:
            raise ValueError('Numerical checks cannot establish physical qualification.')
        verify(result['inputs']); verify(result['dependencies'])
        if sha(path.parent/f"statepoint.{result['batches']}.h5") != result['rawSHA256']:
            raise ValueError('Changed raw statepoint.')
        with openmc.StatePoint(path.parent/f"statepoint.{result['batches']}.h5") as state:
            verify_statepoint_identity(state, result)
        identities[str(path)] = sha(path)
        key = tuple(result[k] for k in ('backing', 'depth', 'seed', 'mode'))
        if key != tuple(row[k] for k in ('backing', 'depth', 'seed', 'mode')):
            raise ValueError('Incorrect case identity.')
        direct, error, response, response_error = [np.asarray(result[k]) for k in ('direct', 'directSE', 'response', 'responseSE')]
        if direct.shape != (2, 2*result['depth'], 4) or error.shape != direct.shape or response.shape != (*direct.shape[:2], 2) or response_error.shape != response.shape:
            raise ValueError('Invalid regional response dimensions.')
        if any(not np.isfinite(x).all() or np.any(x < 0) for x in (direct, error, response, response_error)):
            raise ValueError('Invalid response or error.')
        volume = np.pi*np.diff(np.asarray(result['rCM'])**2)[:, None]*np.diff(result['zCM'])[None, :]
        if not np.allclose(volume, result['volumesCM3'], rtol=1e-12, atol=0):
            raise ValueError('Invalid cylindrical volume.')
        relative = error/np.maximum(direct, 1e-300)
        precision = bool(np.all(direct > 0) and np.all(relative[..., 0] < .05) and np.all(relative[..., 1:] < .10))
        tested = comparison(direct[..., 2:4], error[..., 2:4], response, response_error, False)
        if precision != result['precisionPassed'] or tested['passed'] != result['responsePassed']:
            raise ValueError('Incorrect precision or response verdict.')
        openmc.reset_auto_ids()
        settings = openmc.Settings.from_xml(path.parent/'settings.xml')
        if settings.batches != result['batches'] or settings.particles != result['particlesPerBatch'] or settings.seed != result['seed']:
            raise ValueError('The native history count or seed does not match its result.')
        if settings.statepoint['batches'] != [result['batches']]:
            raise ValueError('The native statepoint does not match its declared batch count.')
        parent = PARENT/f"{result['backing']}-r4-z16-s101"
        original = openmc.Settings.from_xml(parent/'settings.xml')
        for name in ('geometry.xml', 'materials.xml'):
            if sha(path.parent/name) != sha(parent/name):
                raise ValueError('The target geometry or materials changed.')
        source = json.loads((parent/'baseline/source.json').read_text())
        snapshot = json.loads((PARENT/f"{result['backing']}-source.json").read_text())
        if source != snapshot or result['sourceRateS'] != source['result']['neutronRateS']:
            raise ValueError('The physical source identity or rate changed.')
        if result['mode'] == 'windows':
            moments = source_check(settings, original, EDGES)
            if settings.max_history_splits != 64 or len(settings.weight_windows) != 1:
                raise ValueError('Incorrect bounded splitting settings.')
            window = settings.weight_windows[0]
            if not np.array_equal(window.lower_ww_bounds.ravel(), [.02, .5]) or not np.array_equal(window.upper_ww_bounds.ravel(), [.1, 1.5]):
                raise ValueError('Changed birth-normalized windows.')
        else:
            moments = None
            if settings.uniform_source_sampling or len(settings.source) != len(original.source):
                raise ValueError('Analogue control is not the original source proposal.')
            if any(ET.tostring(a.to_xml_element()) != ET.tostring(b.to_xml_element()) for a, b in zip(settings.source, original.source)):
                raise ValueError('The analogue physical source changed.')
        checks.append(dict(backing=result['backing'], depth=result['depth'], seed=result['seed'], mode=result['mode'],
            precisionPassed=precision, maximumFluxRelativeSE=float(relative[..., 0].max()),
            maximumReactionRelativeSE=float(relative[..., 1:].max()), responsePassed=tested['passed'],
            maximumResponseRelativeDifference=tested['maximumRelativeDifference'], weightedMoments=moments))
        records[key] = result
    comparisons = []
    for b in ('copper', 'stainless316'):
        for d in (16, 32):
            a, z = [records[b, d, s, 'windows'] for s in (505, 606)]
            comparisons.append(dict(backing=b, kind='independent seeds', depth=d,
                **comparison(a['direct'], a['directSE'], z['direct'], z['directSE'], True)))
        for s in (505, 606):
            coarse, fine = [records[b, d, s, 'windows'] for d in (16, 32)]
            mapped, errors = collapse(fine['direct'], fine['directSE'], fine['volumesCM3'])
            comparisons.append(dict(backing=b, kind='conservative depth mapping', seed=s,
                **comparison(coarse['direct'], coarse['directSE'], mapped, errors, False)))
            analogue = records[b, 16, s, 'analogue']
            comparisons.append(dict(backing=b, kind='fresh analogue control', seed=s,
                **comparison(coarse['direct'], coarse['directSE'], analogue['direct'], analogue['directSE'], False)))
    # Analogue controls test compatibility; precision admission applies to the new rate estimator.
    passed = all(r['responsePassed'] and (r['mode'] == 'analogue' or r['precisionPassed']) for r in checks) and all(c['passed'] for c in comparisons)
    return dict(status='NUMERICAL_PASS_PHYSICAL_LIMIT' if passed else 'NUMERICAL_LIMIT', qualified=False,
        appIntegrationAllowed=False, runs=checks, comparisons=comparisons, sha256=identities)


if __name__ == '__main__':
    folder = Path(sys.argv[1]); result = audit(folder)
    with (folder/'audit.json').open('x') as stream:
        json.dump(result, stream, indent=2); stream.write('\n')
    print(result['status'])
    print(json.dumps(result['comparisons'], indent=2))

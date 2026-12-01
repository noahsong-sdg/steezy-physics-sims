"""Independently reconstruct transport fields and the added-energy checks."""
import json
import math
from pathlib import Path
import numpy as np
import openmc
from combined_delivered import OUT, sha


def verify():
    campaign = json.loads((OUT/'transport-v2/transport.json').read_text())
    result = json.loads((OUT/'combined-heating.json').read_text())
    if campaign.get('complete') is not True or result.get('complete') is not True:
        raise ValueError('Both campaigns must be complete.')
    expected = {(b,r,d,n,s) for b in ['copper','stainless316']
        for r,d,n in [(2,8,20000),(4,16,40000)] for s in [101,202]}
    actual = [(r['backing'],r['rings'],r['depth'],r['particles'],r['seed']) for r in campaign['runs']]
    if len(actual)!=8 or set(actual)!=expected:
        raise ValueError('Missing, duplicate, stale, or undeclared transport inputs.')
    for path, digest in {**campaign['dependencies'],**result['SHA256']}.items():
        if sha(path)!=digest: raise ValueError(f'Changed dependency: {path}')
    for row in campaign['runs']:
        folder = OUT/f"transport-v2/{row['backing']}-r{row['rings']}-z{row['depth']}-s{row['seed']}"
        for name, digest in row['artifactSHA256'].items():
            if sha(folder/name)!=digest: raise ValueError(f'Changed raw result: {folder/name}')
        scale = row['sourceRateS']*1.602176634e-19
        with openmc.StatePoint(folder/'statepoint.20.h5') as state:
            if int(state.seed)!=row['seed'] or state.n_particles!=row['particles'] or state.n_batches!=20:
                raise ValueError('Native seed or population differs from the recorded input.')
            for key,name,particles in [('neutron','target neutron field',1),('other','target other field',3)]:
                tally = state.get_tally(name=name)
                if not isinstance(tally.filters[2],openmc.CellFilter) or len(tally.filters[2].bins)!=2:
                    raise ValueError('Target material restriction is missing.')
                if key=='neutron' and tally.estimator!='tracklength':
                    raise ValueError('Neutron heating needs the declared track estimator.')
                for quantity,suffix in [('mean','W'),('std_dev','SEW')]:
                    # Raw mesh order has radius fastest, followed by depth.
                    # Particle and target-cell bins follow each mesh bin.
                    raw = getattr(tally,quantity).reshape(2*row['depth'],row['rings']+1,particles,2)
                    array = raw.sum(axis=(2,3)).T*scale
                    if not np.isfinite(array).all() or (array<0).any(): raise ValueError('Invalid native heat field.')
                    np.testing.assert_allclose(array,row[key+suffix],rtol=1e-12,atol=1e-18)
            np.testing.assert_allclose(np.sum(row['neutronW']),
                state.get_tally(name='target neutron integral').mean.sum()*scale,rtol=1e-8,atol=1e-14)
            np.testing.assert_allclose(np.sum(row['otherW']),
                state.get_tally(name='target other total').mean.sum()*scale,rtol=1e-8,atol=1e-14)
    if len(result['transportChecks'])!=8 or any(r['passed'] is not True for r in result['transportChecks']):
        raise ValueError('Transport seed/grid consistency failed.')
    for backing in result['backings']:
        if backing['sourceDrift']>1e-6: raise ValueError('Frozen source drift failed.')
        levels = backing['levels']
        if len(levels)!=3: raise ValueError('Require three thermal levels.')
        for level in levels:
            original = json.loads((OUT/f"{backing['backing']}-increment-level-{level['radialCells']}.json").read_text())
            if original!=level: raise ValueError('Thermal summary differs from its retained output.')
            if max(level['maximumRiseK'])<0 or not np.isfinite(level['maximumRiseK']).all():
                raise ValueError('Nuclear increment is invalid.')
            if max(level['ledgerDifferenceJ'],level['maximumResidualJ'])>1e-8*max(1,level['addedEnergyJ']):
                raise ValueError('Added-energy audit failed.')
        changes = [float(np.max(np.abs(np.array(a['maximumRiseK'])-b['maximumRiseK']))) for a,b in zip(levels,levels[1:])]
        np.testing.assert_array_equal(changes,backing['refinementDifferencesK'])
        if changes[-1]>=.005 or backing['refinementPassed'] is not True:
            raise ValueError('Nuclear temperature refinement failed.')
        peak = max(levels[-1]['maximumRiseK'])
        if peak!=backing['maximumIncrementK']:
            raise ValueError('Incorrect maximum increment.')
        np.testing.assert_array_equal(backing['combinedPeakBracketK'],[backing['baselinePeakK'],backing['baselinePeakK']+peak])
    if len(result['backings'])!=2 or result.get('numericalChecksPassed') is not True:
        raise ValueError('The complete numerical gate did not pass.')
    for record in [campaign,result]:
        if record['qualified'] is not False or record['appIntegrationAllowed'] is not False:
            raise ValueError('Numerical checks cannot admit device or app results.')
    report = dict(verified=True,transportRuns=8,thermalLevels=6,qualified=False,appIntegrationAllowed=False,
        transportSHA256=sha(OUT/'transport-v2/transport.json'),combinedSHA256=sha(OUT/'combined-heating.json'))
    (OUT/'independent-verification.json').write_text(json.dumps(report,indent=2)+'\n')
    print('Verified eight raw transport runs, six thermal increments, identities, and unresolved physical gates.')


if __name__=='__main__': verify()

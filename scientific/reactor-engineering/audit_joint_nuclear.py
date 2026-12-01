"""Independent ledger and pointwise peak-bracket reconstruction."""
import json
import math
import numpy as np
from joint_nuclear import ROOT,OUT,JOINT,TRANSPORT,validate_identities,sha


def audit(result):
    if result.get('complete') is not True: raise ValueError('Incomplete joint nuclear campaign.')
    joint=json.loads((JOINT/'joint-target.json').read_text())
    transport=json.loads((TRANSPORT/'transport.json').read_text())
    primary={(r['backing'],r['name']):r for r in joint['cases'] if not r.get('excluded')}
    keys=[(r['backing'],r['name']) for r in result['cases']]
    if len(keys)!=18 or set(keys)!=set(primary): raise ValueError('Missing, duplicate, or stale joint nuclear cases.')
    if result['excluded']!=[r for r in joint['cases'] if r.get('excluded')]:
        raise ValueError('The eight exclusions changed.')
    validate_identities(result['SHA256'])
    validate_identities(joint['SHA256']);validate_identities(transport['dependencies'])
    for record in transport['runs']:
        folder=TRANSPORT/f"{record['backing']}-r{record['rings']}-z{record['depth']}-s{record['seed']}"
        validate_identities({str(folder/name):digest for name,digest in record['artifactSHA256'].items()})
    for row in result['cases']:
        parent=primary[row['backing'],row['name']]
        if len(row['levels'])!=2 or row['primaryDifferenceK']!=parent['finalDifferenceK']:
            raise ValueError('Stale primary comparison or missing level.')
        fine=[r for r in transport['runs'] if r['backing']==row['backing'] and r['rings']==4]
        # Reconstruct the global overcount directly, independent of the runner helper.
        neutron=(np.asarray(fine[0]['neutronW'])+fine[1]['neutronW'])/2
        se=np.hypot(fine[0]['neutronSEW'],fine[1]['neutronSEW'])/2
        secondary=(fine[0]['otherTotalW']+fine[1]['otherTotalW'])/2
        secondary_se=math.hypot(fine[0]['otherTotalConservativeSEW'],fine[1]['otherTotalConservativeSEW'])/2
        total=float(np.sum(neutron+5*se+secondary+5*secondary_se))
        source=json.loads((ROOT/f"output/graduate-target-joint-20261129/{row['backing']}-joint-2/input.json").read_text())
        snapshot=json.loads((TRANSPORT/f"{row['backing']}-source.json").read_text())
        if source['source']!=snapshot['beam']: raise ValueError('Beam identity differs.')
        reference=snapshot['result']['neutronRateS']
        scales=np.array([r['neutronRateS']/reference if r['beamOn'] else 0. for r in source['history']])
        drift=max(abs(s-1) for s,r in zip(scales,source['history']) if r['beamOn'])
        if drift>1e-6 or drift!=row['sourceDrift']: raise ValueError('The frozen source drift changed.')
        expected_energy=total*float(np.dot(np.diff([r['timeS'] for r in source['history']]),scales[:-1]))
        for level,base in zip(row['levels'],parent['levels']):
            rise=np.asarray(level['riseK'])
            if level['radialCells']!=base['radialCells'] or level['timesS']!=base['timesS']:
                raise ValueError('The primary and increment histories differ.')
            if len(rise)!=len(base['peakK']) or not np.isfinite(rise).all() or min(rise)<-1e-10:
                raise ValueError('Invalid temperature increment.')
            if not math.isclose(total,level['addedPowerW'],rel_tol=1e-12,abs_tol=1e-14):
                raise ValueError('Nonconservative added power.')
            if not math.isclose(expected_energy,level['addedEnergyJ'],rel_tol=1e-12,abs_tol=1e-14):
                raise ValueError('Incorrect integrated source energy.')
            if max(level['residualJ'],level['integralDifferenceJ'])>1e-8*max(1,expected_energy):
                raise ValueError('Added-energy ledger failed.')
            expected=[max(base['peakK']),float(np.max(np.array(base['peakK'])+rise))]
            np.testing.assert_allclose(level['combinedPeakBracketK'],expected,rtol=0,atol=1e-12)
        difference=float(np.max(np.abs(np.array(row['levels'][0]['riseK'])-row['levels'][1]['riseK'])))
        if difference!=row['finalDifferenceK'] or difference>=.005: raise ValueError('Nuclear refinement failed.')
    if result.get('qualified') is not False or result.get('appIntegrationAllowed') is not False:
        raise ValueError('The sensitivity screen cannot admit physical app results.')
    if result.get('numericalPassed') is not True: raise ValueError('The numerical gate did not pass.')
    summary=dict(verified=True,admittedCases=18,thermalLevels=36,excludedCases=8,backings=[])
    for backing in ['copper','stainless316']:
        rows=[r for r in result['cases'] if r['backing']==backing]
        brackets=[r['levels'][-1]['combinedPeakBracketK'] for r in rows]
        margins=[r['primaryDifferenceK']+r['finalDifferenceK'] for r in rows]
        summary['backings'].append(dict(backing=backing,maximumIncrementK=max(max(r['levels'][-1]['riseK']) for r in rows),
            maximumFinalDifferenceK=max(r['finalDifferenceK'] for r in rows),
            conditionalPeakEnvelopeK=[min(b[0] for b in brackets),max(b[1] for b in brackets)],
            numericalExpandedEnvelopeK=[min(b[0]-m for b,m in zip(brackets,margins)),max(b[1]+m for b,m in zip(brackets,margins))]))
    return summary


if __name__=='__main__':
    result=audit(json.loads((OUT/'joint-nuclear.json').read_text()))
    result['resultSHA256']=sha(OUT/'joint-nuclear.json')
    (OUT/'audit.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))

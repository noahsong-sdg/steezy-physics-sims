"""Bound the prompt nuclear increment on the retained charged thermal histories."""
from copy import deepcopy
import hashlib
import json
import math
from pathlib import Path
import numpy as np
from thermal import solve, grids

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'output/graduate-study-losses-20261130'


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def overlap(source, destination, radial=False):
    source, destination = np.asarray(source), np.asarray(destination)
    if (np.diff(source)<=0).any() or (np.diff(destination)<=0).any() or not np.isfinite(np.r_[source,destination]).all():
        raise ValueError('Deposition edges must be finite and increase.')
    if not np.allclose([source[0],source[-1]],[destination[0],destination[-1]],rtol=0,atol=1e-14):
        raise ValueError('Deposition and thermal domains differ.')
    if radial:
        source, destination = source**2, destination**2
    weights = np.maximum(0,np.minimum(destination[1:,None],source[None,1:])-
                         np.maximum(destination[:-1,None],source[None,:-1]))/np.diff(source)
    if not np.allclose(weights.sum(axis=0),1,rtol=0,atol=1e-12):
        raise ValueError('Deposition remapping loses power.')
    return weights


def remap(record, values, r, z):
    values = np.asarray(values)
    if values.shape != (len(record['rM'])-1,len(record['zM'])-1) or not np.isfinite(values).all() or (values<0).any():
        raise ValueError('Invalid or stale radial/depth power field.')
    mapped = overlap(record['rM'],r,True) @ values @ overlap(record['zM'],z).T
    if not math.isclose(float(mapped.sum()),float(values.sum()),rel_tol=1e-12,abs_tol=1e-14):
        raise ValueError('Nuclear power does not close after remapping.')
    return mapped


def main():
    campaign = json.loads((OUT/'transport-v2/transport.json').read_text())
    if campaign.get('complete') is not True or len(campaign['runs']) != 8:
        raise ValueError('Require all eight transport runs.')
    for path, expected in campaign['dependencies'].items():
        if sha(path) != expected:
            raise ValueError(f'Changed transport dependency: {path}')
    for record in campaign['runs']:
        folder = OUT/f"transport-v2/{record['backing']}-r{record['rings']}-z{record['depth']}-s{record['seed']}"
        for name, expected in record['artifactSHA256'].items():
            if sha(folder/name) != expected:
                raise ValueError(f'Changed raw transport artifact: {folder/name}')
    result = dict(qualified=False,appIntegrationAllowed=False,transportChecks=[],backings=[],SHA256={})
    retained = ROOT/'output/graduate-target-joint-20261129'
    prior = json.loads((retained/'campaign.json').read_text())
    for backing in ['copper','stainless316']:
        rows = [r for r in campaign['runs'] if r['backing']==backing]
        for left,right,label in [(rows[0],rows[1],'coarse seeds'),(rows[2],rows[3],'fine seeds'),(rows[0],rows[2],'seed 101 grid'),(rows[1],rows[3],'seed 202 grid')]:
            mean = lambda r:float(np.sum(r['neutronW']))+r['otherTotalW']
            error = lambda r:float(np.sum(r['neutronSEW']))+r['otherTotalConservativeSEW']
            allowance = 5*(error(left)+error(right))
            result['transportChecks'].append(dict(backing=backing,comparison=label,differenceW=abs(mean(left)-mean(right)),
                allowanceW=allowance,passed=abs(mean(left)-mean(right))<=allowance))
        fine = rows[2:]
        field = np.mean([r['neutronW'] for r in fine],axis=0)
        standard_error = np.sqrt(sum(np.asarray(r['neutronSEW'])**2 for r in fine))/2
        other = sum(r['otherTotalW'] for r in fine)/2
        other_error = math.sqrt(sum(r['otherTotalConservativeSEW']**2 for r in fine))/2
        envelope = field+5*standard_error+other+5*other_error
        # Every source bin receives the whole target secondary budget.
        # This overcount is a thermal sensitivity, not a physical energy ledger.
        record = fine[0]
        source_path = retained/f'{backing}-joint-2/input.json'
        case_path = retained/f'{backing}-joint-2/case.json'
        identity = next(r for r in prior['jointCases'] if r['backing']==backing and r['level']==2)
        if sha(source_path)!=identity['inputSHA256'] or sha(case_path)!=identity['caseSHA256']:
            raise ValueError('The retained thermal inputs changed.')
        source = json.loads(source_path.read_text())
        snapshot_path = OUT/f'transport-v2/{backing}-source.json'
        snapshot = json.loads(snapshot_path.read_text())
        if source['source'] != snapshot['beam']:
            raise ValueError('Nuclear and charged sources differ.')
        settings = json.loads(case_path.read_text())
        rates = np.array([r['neutronRateS'] for r in source['history']])
        # Only nonzero-production intervals use a frozen response.
        active = np.array([bool(r['beamOn']) for r in source['history']])
        rate = snapshot['result']['neutronRateS']
        drift = float(np.max(np.abs(rates[active]/rate-1)))
        if drift>1e-6:
            raise ValueError('The target source changes beyond the frozen-response allowance.')
        scales = np.where(active,rates/rate,0.)
        increment_source = deepcopy(source)
        increment_source['config']['initialK'] = settings['coolant']['inletK']
        for row in increment_source['history']:
            row['cellDepositedPowerW'] = [0.]*len(row['cellDepositedPowerW'])
            row['assemblyHeatW'] = 0.
        levels = []
        for nr,nf,nb,nc,dt in [(64,8,16,16,.00078125),(128,16,32,32,.000390625),(256,32,64,64,.0001953125)]:
            run = deepcopy(increment_source)
            run['config'].update(depthCells=nf,backingCells=nb)
            for row in run['history']:
                row['cellDepositedPowerW'] = [0.]*(nf+nb)
            case = deepcopy(settings);case.update(radialCells=nr,coolantCells=nc,maxStepS=dt)
            r,z,*_ = grids(run,case)
            power = remap(record,envelope,r,z)
            added = scales[:,None,None]*power
            response = solve(run,case,additional_power=added,retain_fields=False)
            times = np.array([h['timeS'] for h in response['history']])
            expected = float(np.dot(np.diff(times),scales[:-1])*power.sum())
            residual = max(abs(h['energyResidualJ']) for h in response['history'])
            ledger = abs(response['history'][-1]['depositedJ']-expected)
            if residual>1e-8*max(1,expected) or ledger>1e-8*max(1,expected):
                raise ValueError('The added-source energy audit failed.')
            entry = dict(radialCells=nr,filmCells=nf,backingCells=nb,coolantCells=nc,maxStepS=dt,
                timesS=times.tolist(),maximumRiseK=[h['maximumK']-case['coolant']['inletK'] for h in response['history']],
                mappedPowerW=float(power.sum()),addedEnergyJ=expected,ledgerDifferenceJ=ledger,maximumResidualJ=residual)
            levels.append(entry)
            (OUT/f'{backing}-increment-level-{nr}.json').write_text(json.dumps(entry,indent=2)+'\n')
            print(backing,nr,'upper increment K',max(entry['maximumRiseK']),flush=True)
        changes = [float(max(abs(np.asarray(a['maximumRiseK'])-b['maximumRiseK']))) for a,b in zip(levels,levels[1:])]
        result['backings'].append(dict(backing=backing,sourceDrift=drift,neutronMeanW=float(field.sum()),otherMeanW=other,
            envelopeOvercountW=float(envelope.sum()),emptySecondaryBins=int(np.sum(np.mean([r['otherW'] for r in fine],axis=0)==0)),
            maximumIncrementK=max(levels[-1]['maximumRiseK']),refinementDifferencesK=changes,
            refinementPassed=changes[-1]<.005,levels=levels,
            baselinePeakK=identity['maximumK'],combinedPeakBracketK=[identity['maximumK'],identity['maximumK']+max(levels[-1]['maximumRiseK'])]))
        for path in [source_path,case_path,snapshot_path,retained/'campaign.json',Path(__file__),Path(__file__).with_name('thermal.py')]:
            result['SHA256'][str(path)] = sha(path)
        result['complete'] = False
        (OUT/'combined-heating.json').write_text(json.dumps(result,indent=2)+'\n')
    result['complete'] = True
    result['numericalChecksPassed'] = all(r['passed'] for r in result['transportChecks']) and all(r['refinementPassed'] for r in result['backings'])
    (OUT/'combined-heating.json').write_text(json.dumps(result,indent=2)+'\n')
    if not result['numericalChecksPassed']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()

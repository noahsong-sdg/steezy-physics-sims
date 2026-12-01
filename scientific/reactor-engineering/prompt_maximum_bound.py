"""A passive-system bound that does not reuse a coarse thermal increment."""
import json
from pathlib import Path
import sys
import numpy as np
from combined_delivered import ROOT, sha, remap
from joint_nuclear import TRANSPORT, envelope, validate_identities
from thermal import grids
from strict_joint import LEVELS


def temperature_bound(times, scales, alpha):
    times, scales = np.asarray(times), np.asarray(scales)
    if (times.ndim != 1 or times.shape != scales.shape or len(times) < 2 or times[0] != 0
            or not np.isfinite(times).all() or np.any(np.diff(times) <= 0)
            or not np.isfinite(scales).all() or np.any(scales < 0) or not np.isfinite(alpha) or alpha < 0):
        raise ValueError('Supply finite increasing times and nonnegative heating.')
    return np.r_[0., np.cumsum(np.diff(times)*scales[:-1])*alpha]


def run(output):
    output = Path(output)
    if output.exists():
        raise FileExistsError(output)
    transport = json.loads((TRANSPORT/'transport.json').read_text())
    validate_identities(transport['dependencies'])
    paths = [Path(__file__), TRANSPORT/'transport.json', Path(__file__).with_name('combined_delivered.py'),
             Path(__file__).with_name('joint_nuclear.py'), Path(__file__).with_name('thermal.py'),
             Path(__file__).with_name('strict_joint.py'), ROOT/'docs/requirements/studies/S-02-PROMPT-MAXIMUM-BOUND.md']
    result = dict(qualified=False, appIntegrationAllowed=False, backings=[])
    for backing in ('copper', 'stainless316'):
        fine = [r for r in transport['runs'] if r['backing'] == backing and r['rings'] == 4]
        field = envelope(fine)
        for row in fine:
            directory = TRANSPORT/f"{backing}-r4-z{row['depth']}-s{row['seed']}"
            validate_identities({str(directory/n): h for n, h in row['artifactSHA256'].items()})
        old = ROOT/f'output/graduate-target-joint-20261129/{backing}-joint-2'
        source = json.loads((old/'input.json').read_text())
        settings = json.loads((old/'case.json').read_text())
        snapshot = json.loads((TRANSPORT/f'{backing}-source.json').read_text())
        if source['source'] != snapshot['beam']:
            raise ValueError('Charged and nuclear sources differ.')
        r, z = np.asarray(fine[0]['rM']), np.asarray(fine[0]['zM'])
        cfg = source['config']
        cv = np.where((z[:-1]+z[1:])/2 < cfg['filmThicknessM'],
                      cfg['filmHeatCapacityJm3K'], cfg['backingHeatCapacityJm3K'])
        capacity = np.pi*np.diff(r*r)[:, None]*np.diff(z)[None, :]*cv
        alpha = float(np.max(field/capacity))
        remapping = []
        for nr, nc, dt in LEVELS:
            case = dict(settings, radialCells=nr, coolantCells=nc, maxStepS=dt)
            rr, zz, rings, _, material_cv, _ = grids(source, case)
            mapped = remap(fine[0], field, rr, zz)
            rate = float(np.max(mapped/(rings[:, None]*np.diff(zz)[None, :]*material_cv)))
            if rate > alpha*(1+1e-12):
                raise ValueError('Remapping increased the maximum heating rate.')
            remapping.append(dict(radialCells=nr, maximumHeatingKS=rate))
        times = [r['timeS'] for r in source['history']]
        scales = [r['neutronRateS']/snapshot['result']['neutronRateS'] if r['beamOn'] else 0. for r in source['history']]
        bound = temperature_bound(times, scales, alpha)
        result['backings'].append(dict(backing=backing, maximumHeatingKS=alpha, timesS=times,
            boundK=bound.tolist(), maximumIncrementBoundK=float(max(bound)), remapping=remapping))
        paths += [old/'input.json', old/'case.json', TRANSPORT/f'{backing}-source.json']
    result['sha256'] = {str(p): sha(p) for p in paths}
    with output.open('x') as stream:
        json.dump(result, stream, indent=2)
        stream.write('\n')
    print([(r['backing'], r['maximumIncrementBoundK']) for r in result['backings']])


if __name__ == '__main__':
    run(sys.argv[1])

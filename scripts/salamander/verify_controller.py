"""Verify the actual coupled controller against the frozen MOOSE references."""
import hashlib
import json
from pathlib import Path
import subprocess
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = Path('/Users/noahs/Developer/fusion-framework-benchmark/film-thermal')
SOURCE = OUTPUT.parent/'film-thermal-source.json'


def read_run(n, tolerance):
    path = OUTPUT/f'controller-isotope-n{n}-rtol{tolerance}-atol1e-8.json'
    run = json.loads(path.read_text())
    assert 'error' not in run, run.get('error')
    for name, digest in run['hashes'].items():
        assert hashlib.sha256((ROOT/'src'/name).read_bytes()).hexdigest() == digest
    result = run['result']
    assert result['solver']['maxPackingRoundoff'] <= result['solver']['packingRoundoffBound']
    assert len(run['trace']) == 1+2*result['solver']['acceptedSteps']
    times = [r['time'] for r in run['trace']]
    assert times[0] == 0 and times[-1] == 15 and np.all(np.diff(times)>0)
    for row in result['history']:
        inventory = run['beam']['materialColumnM2']*run['beam']['beamAreaM2']
        assert max(abs(v) for v in row['atomResiduals'].values())/inventory < 1e-10
        assert abs(row['energy']['thermalResidualJ']) < 1e-6
        assert abs(row['energy']['beamResidualJ']) < 1e-6
    return run


def curve_difference(a, b):
    ta, tb = [r['time'] for r in a], [r['time'] for r in b]
    union = np.union1d(ta, tb)
    return max(float(np.max(np.abs(np.interp(union, ta, [r[k] for r in a])-
                                   np.interp(union, tb, [r[k] for r in b]))))
               for k in ['maximum_rise', 'back_rise'])


def main():
    original = json.loads((OUTPUT/'verification.json').read_text())
    assert all(g['passed'] for g in original['gates'].values())
    for name, digest in original['thermalCodeHashes'].items():
        assert hashlib.sha256((ROOT/name).read_bytes()).hexdigest() == digest
    fresh = OUTPUT/'controller-current-source.json'
    subprocess.run([str(ROOT/'node_modules/.bin/tsx'),str(ROOT/'scripts/salamander/export-source.ts'),str(fresh),'400'],cwd=ROOT,check=True)
    source, current = json.loads(SOURCE.read_text()), json.loads(fresh.read_text())
    assert source['hashes'] == original['sourceHashes']
    source.pop('hashes'); current_hashes = current.pop('hashes')
    assert source == current, 'The physical source or thermal definition changed.'
    runs = {n:read_run(n,'1e-8') for n in [16,32,64]}
    coarse = read_run(32,'1e-7')
    for run in [*runs.values(),coarse]:
        assert run['beam'] == source['beam']
    time_error = curve_difference(coarse['trace'],runs[32]['trace'])
    spatial_errors = [curve_difference(runs[a]['trace'],runs[b]['trace']) for a,b in [(16,32),(32,64)]]
    assert time_error < .001 and spatial_errors[-1] < .001
    assert spatial_errors[-1] < spatial_errors[0]
    thermal = json.loads((OUTPUT/'thermal-summary.json').read_text())
    gates = {}
    for backing in ['copper','stainless316']:
        rows = json.loads((OUTPUT/f'thermal-graded-{backing}-n128-steps4000-envelope0/rows.json').read_text())
        difference = curve_difference(runs[64]['trace'],rows)
        t = thermal[backing]
        budget = difference+t['mooseTimeRefinementK'][-1]+t['mooseSpaceRefinementK']+t['conservativeSourceBoundK']
        assert budget < .001, (backing,budget)
        gates[backing] = dict(controllerVersusMooseK=difference,temperatureBudgetK=budget,passed=True)
    result = dict(gates=gates,timeRefinementK=time_error,spaceRefinementK=spatial_errors,
                  hashes=runs[64]['hashes'],currentSourceHashes=current_hashes,
                  originalVerificationSHA256=hashlib.sha256((OUTPUT/'verification.json').read_bytes()).hexdigest(),
                  scope='Frozen-source conduction check. The controller does not yet include returning nuclear heating.')
    (OUTPUT/'controller-verification.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))


if __name__ == '__main__':
    main()

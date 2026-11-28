"""Check fixed-source live radiation coupling without replacing historical evidence."""
import hashlib
import json
import subprocess
import numpy as np
from verify_controller import ROOT, OUTPUT, SOURCE, curve_difference


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    original = json.loads((OUTPUT/'verification.json').read_text())
    assert all(g['passed'] for g in original['gates'].values())
    for name, expected in original['thermalCodeHashes'].items():
        assert digest(ROOT/name) == expected
    fresh = OUTPUT/'live-current-source.json'
    subprocess.run([str(ROOT/'node_modules/.bin/tsx'), str(ROOT/'scripts/salamander/export-source.ts'), str(fresh), '400'], cwd=ROOT, check=True)
    source, current = json.loads(SOURCE.read_text()), json.loads(fresh.read_text())
    assert source.pop('hashes') == original['sourceHashes']
    current.pop('hashes')
    assert source == current, 'Physical source or thermal definition changed.'
    data_path = ROOT/'web-assets/marathon-reference/salamander-beam-target.json'
    data = json.loads(data_path.read_text())
    thermal = json.loads((OUTPUT/'thermal-summary.json').read_text())
    cases = {}
    for backing in ['copper', 'stainless316']:
        def read(n, tolerance='1e-8'):
            run = json.loads((OUTPUT/f'controller-live-{backing}-n{n}-rtol{tolerance}-atol1e-8.json').read_text())
            assert 'error' not in run, run.get('error')
            assert run['beam'] == source['beam']
            assert run['config']['radiationBacking'] == backing
            for name, expected in run['hashes'].items():
                assert digest(ROOT/'src'/name) == expected
            assert run['radiationDataSHA256'] == digest(data_path)
            result = run['result']
            assert result['solver']['maxPackingRoundoff'] <= result['solver']['packingRoundoffBound']
            assert len(run['trace']) == 1+2*result['solver']['acceptedSteps']
            times = [r['time'] for r in run['trace']]
            assert times[0] == 0 and times[-1] == 15 and np.all(np.diff(times)>0)
            assert result['radiation']['maxRelativeSourceDrift'] <= 1e-6
            power = next(c['resolvedNuclearW'] for c in data['cases'] if c['id'] == backing)
            assert abs(sum(result['radiation']['cellPowerW'])-power) < 1e-11
            assert abs(result['final']['energy']['transportDepositedJ']-10*power) < 1e-10
            for row in result['history']:
                inventory = run['beam']['materialColumnM2']*run['beam']['beamAreaM2']
                assert max(abs(v) for v in row['atomResiduals'].values())/inventory < 1e-10
                energy = row['energy']
                assert abs(energy['thermalResidualJ']) < 1e-6
                assert abs(energy['beamResidualJ']) < 1e-6
                assert abs(energy['depositedJ']-energy['primaryDepositedJ']-energy['transportDepositedJ']) < 1e-10
                if row['timeS'] > 10:
                    assert row['radiationHeatW'] == 0
            return run
        runs = {n:read(n) for n in [16,32,64]}
        coarse = read(32, '1e-7')
        time_error = curve_difference(coarse['trace'], runs[32]['trace'])
        space = [curve_difference(runs[a]['trace'], runs[b]['trace']) for a,b in [(16,32),(32,64)]]
        assert time_error < .001 and space[-1] < .001 and space[-1] < space[0]
        rows = json.loads((OUTPUT/f'thermal-graded-{backing}-n128-steps4000-envelope0/rows.json').read_text())
        difference = curve_difference(runs[64]['trace'], rows)
        t = thermal[backing]
        budget = difference+t['mooseTimeRefinementK'][-1]+t['mooseSpaceRefinementK']+t['conservativeSourceBoundK']
        assert budget < .001, (backing, budget)
        cases[backing] = dict(passed=True, controllerVersusMooseK=difference, temperatureBudgetK=budget,
            timeRefinementK=time_error, spaceRefinementK=space,
            maxRelativeSourceDrift=runs[64]['result']['radiation']['maxRelativeSourceDrift'],
            finalEnergy=runs[64]['result']['final']['energy'], hashes=runs[64]['hashes'])
    result = dict(cases=cases, radiationDataSHA256=digest(data_path),
        originalVerificationSHA256=digest(OUTPUT/'verification.json'),
        scope='Prompt, cold fixed-source radiation heating. Film secondary heating is bounded, not spatially resolved. Full radiation escape and secondary reaction-Q balance remains open.')
    (OUTPUT/'live-radiation-verification.json').write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()

"""Compare one personal-use Maxwellian rate without exporting source values."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from check_lithium_populations import load_source, reference


def interpolate(grid, values, target, method):
    grid, values = np.asarray(grid), np.asarray(values)
    if (grid.ndim != 1 or len(grid) < 2 or values.shape != grid.shape
            or not np.isfinite(grid).all() or not np.isfinite(values).all()
            or np.any(grid <= 0) or np.any(values <= 0) or np.any(np.diff(grid) <= 0)
            or not np.isfinite(target) or not grid[0] <= target <= grid[-1]):
        raise ValueError('Require positive ordered finite data and an in-range target.')
    if method == 'log-log':
        return float(np.exp(np.interp(np.log(target), np.log(grid), np.log(values))))
    if method == 'linear-linear':
        return float(np.interp(target, grid, values))
    if method == 'log-linear':
        return float(np.interp(np.log(target), np.log(grid), values))
    raise ValueError('Unknown interpolation method.')


if __name__ == '__main__':
    source, paper, output, private = map(Path, sys.argv[1:])
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    base = Path('docs/reviews/graduate-lithium-inelastic-source-20261130')
    inventory = json.loads((base/'osorio-source-inventory.json').read_text())
    expected = next(r['sha256'] for r in inventory['records'] if r.get('file') == 'paper.html')
    if digest(paper) != expected: raise ValueError('Changed paper source.')
    text = paper.read_text()
    table = text.split('<table id="S2.T4.1"', 1)[1].split('</table>', 1)[0]
    for token in ['This Work', 'Schweinzer et al. (1999)', '3.28(', '3.33(', 'alttext="-08"']:
        if token not in table: raise ValueError('Published table convention changed.')
    levels, temperatures, pairs = load_source(source)
    if not np.array_equal(levels[:2, 0], [2., 6.]): raise ValueError('Changed resonance weights.')
    if levels[0, 1] != 0 or not 14000 < levels[1, 1] < 15000: raise ValueError('Changed resonance levels.')
    private.mkdir(exist_ok=False)
    rows = []
    for method in ['log-log', 'linear-linear', 'log-linear']:
        strength = interpolate(temperatures, pairs[(1, 0)], 8000., method)
        matrix, _, _, scale = reference(levels[:2], 8000., {(1, 0): strength})
        rate = float(matrix[1, 0]*scale)
        earlier_error = abs(rate/(3.33e-8*1e-6)-1)
        independent_ratio = rate/(3.28e-8*1e-6)
        rows.append(dict(method=method, strength=strength, rateM3S=rate,
            earlierRelativeError=earlier_error, independentRatio=independent_ratio,
            consistencyPassed=earlier_error <= .05, independentScreenPassed=.5 <= independent_ratio <= 2.))
    result = dict(temperatureK=8000., methods=rows)
    (private/'results.json').write_text(json.dumps(result, indent=2)+'\n')
    summary = dict(sourceSHA256=digest(source), paperSHA256=digest(paper),
        protocolSHA256=digest(base/'RESONANCE-RATE-PROTOCOL.md'), runnerSHA256=digest(Path(__file__)),
        helperSHA256=digest(Path(__file__).with_name('check_lithium_populations.py')),
        privateResultSHA256=digest(private/'results.json'),
        methods=[{k: row[k] for k in ['method', 'consistencyPassed', 'independentScreenPassed']} for row in rows],
        primaryMethod='log-log', experimentalValidation=False, numericalDataAdmitted=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps(summary['methods']))

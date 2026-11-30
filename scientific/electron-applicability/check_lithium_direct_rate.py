"""Check two published resonance rates at exact personal-use source nodes."""
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from scipy.constants import Boltzmann, h, c
from check_lithium_populations import load_source, reference


def exact_node(temperatures, target):
    matches = np.flatnonzero(np.asarray(temperatures) == target)
    if len(matches) != 1:
        raise ValueError('Require exactly one matching temperature node.')
    return int(matches[0])


if __name__ == '__main__':
    source, paper, output, private = map(Path, sys.argv[1:])
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    base = Path('docs/reviews/graduate-lithium-inelastic-source-20261130')
    inventory = json.loads((base/'osorio-source-inventory.json').read_text())
    expected = next(r['sha256'] for r in inventory['records'] if r.get('file') == 'paper.html')
    if digest(paper) != expected: raise ValueError('Changed paper source.')
    text = paper.read_text()
    for label, coefficient in [('20 000 K', '1.98('), ('50 000 K', '4.59(')]:
        section = text.split(label, 1)[1].split('</tr>', 2)[1]
        if coefficient not in section or 'alttext="-"' not in section:
            raise ValueError('Changed published rate row.')
    levels, temperatures, pairs = load_source(source)
    if not np.array_equal(levels[:2, 0], [2., 6.]): raise ValueError('Changed resonance weights.')
    if levels[0, 1] != 0 or not 14000 < levels[1, 1] < 15000: raise ValueError('Changed resonance levels.')
    rows = []
    for temperature, published in [(20000., 1.98e-7), (50000., 4.59e-7)]:
        index = exact_node(temperatures, temperature)
        strength = pairs[(1, 0)][index]
        matrix, _, _, scale = reference(levels[:2], temperature, {(1, 0): strength})
        rate = float(matrix[1, 0]*scale)
        down = 8.629e-12*strength/(levels[1, 0]*np.sqrt(temperature))
        independent = down*levels[1, 0]/levels[0, 0]*np.exp(-(levels[1, 1]-levels[0, 1])*h*c*100/(Boltzmann*temperature))
        error = float(abs(rate/independent-1))
        ratio = float(rate/(published*1e-6))
        rows.append(dict(temperatureK=temperature, node=index, rateM3S=rate, independentRatio=ratio,
            conversionRelativeError=error, conversionPassed=error <= 1e-12, methodScreenPassed=.5 <= ratio <= 2.))
    private.mkdir(exist_ok=False)
    (private/'results.json').write_text(json.dumps(rows, indent=2)+'\n')
    summary = dict(sourceSHA256=digest(source), paperSHA256=digest(paper),
        protocolSHA256=digest(base/'DIRECT-RATE-PROTOCOL.md'), runnerSHA256=digest(Path(__file__)),
        helperSHA256=digest(Path(__file__).with_name('check_lithium_populations.py')),
        privateResultSHA256=digest(private/'results.json'),
        cases=[{k: row[k] for k in ['temperatureK', 'node', 'conversionPassed', 'methodScreenPassed']} for row in rows],
        experimentalValidation=False, numericalDataAdmitted=False, appIntegrationAllowed=False)
    output.write_text(json.dumps(summary, indent=2)+'\n')
    print(json.dumps(summary['cases']))

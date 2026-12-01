"""Independent continuous-time inventory and outlet comparison."""
import csv
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
from scipy.linalg import expm

root = Path(sys.argv[1]) if len(sys.argv) == 2 else Path('output/graduate-continuous-reference-20261129')
rows = [{k: float(v) for k, v in r.items()} for r in csv.DictReader((root / 'results.csv').open())]
assert len(rows) == 27
lookup = {(r['tau_s'], int(r['cells']), int(r['steps'])): r for r in rows}
assert len(lookup) == 27
assert all(np.isfinite(v) for r in rows for v in r.values())
assert max(r['balance'] for r in rows) < 1e-10


def independent(tau, cells):
    """Build face fluxes and explicit accumulator states; solve by matrix exponential."""
    outputs = []
    for mass, fraction in [(6, .0759), (7, 1-.0759)]:
        beta = mass*1.66053906892e-27*8500**2*.12**2/(2*1.380649e-23*500)
        width = 1/cells
        jump = beta*width
        # Face flux is a linear function of the two adjacent cell inventories.
        outward = 4*.02/.12**2 * np.arange(1, cells)*cells * jump/(-np.expm1(-jump))
        inward = outward*np.exp(-jump)
        matrix = np.zeros((cells+3, cells+3))
        for face in range(cells-1):
            matrix[face, face] -= outward[face]
            matrix[face+1, face] += outward[face]
            matrix[face, face+1] += inward[face]
            matrix[face+1, face+1] -= inward[face]
        for i in range(cells):
            matrix[i, i] -= 1/tau
            matrix[i, -1] = fraction/(tau*cells)
            matrix[cells if i < cells//2 else cells+1, i] = 1/tau
        initial = np.zeros(cells+3)
        initial[:cells] = fraction/cells
        initial[-1] = 1
        final = expm(matrix*(5*tau)) @ initial
        assert np.min(final) >= 0
        assert abs(sum(final[:-1])-6*fraction) < 1e-9
        outputs.append((sum(final[:cells]), final[cells], final[cells+1], sum(final[:cells//2])/tau))
    light, heavy = outputs
    return {'instant_purity': light[3]/(light[3]+heavy[3]),
            'integrated_purity': light[1]/(light[1]+heavy[1]),
            'light_recovery': light[1]/(6*.0759),
            'product_rate': light[3]+heavy[3]}


def observables(row):
    return {**{key: row[key] for key in ['instant_purity', 'integrated_purity', 'light_recovery']},
            'product_rate': row['product_rate_light']+row['product_rate_heavy']}


def differences(coarse, fine):
    assert all(v > 0 for v in fine.values())
    return {key: abs(coarse[key]-fine[key])/fine[key] for key in fine}


checks = []
for tau in [.05, .5, 5.]:
    fine = observables(lookup[tau, 128, 2048])
    for kind, other in [('space', observables(lookup[tau, 64, 2048])),
                        ('time', observables(lookup[tau, 128, 1024])),
                        ('independent', independent(tau, 128))]:
        error = differences(other, fine)
        checks.append({'tau_s': tau, 'check': kind, 'relative_differences': error})
        assert max(error.values()) < .01, checks[-1]
evidence = {'status': 'PASS', 'rows': len(rows), 'checks': checks,
            'max_balance': max(r['balance'] for r in rows),
            'finest': [r for r in rows if r['cells'] == 128 and r['steps'] == 2048],
            'source_sha256': {str(p): hashlib.sha256(p.read_bytes()).hexdigest()
                              for p in [Path('scientific/continuous-extraction/reference.rs'), Path(__file__)]},
            'scope': 'Prescribed rotating neutral gas; distributed feed and uniform removal; not a device prediction'}
(root / 'evidence.json').write_text(json.dumps(evidence, indent=2)+'\n')
print(json.dumps(evidence))

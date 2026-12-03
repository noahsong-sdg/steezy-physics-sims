"""Record an independent Xtrack CPU comparison; never claim experimental validation."""
import hashlib
import importlib.metadata
import json
import math
from pathlib import Path
import sys

import numpy as np
import xtrack as xt
import xobjects as xo

LATTICE = [("D1", .25, 0), ("QF", .15, 1), ("D2", .5, 0), ("QD", .15, -1), ("D3", .25, 0)]
RIGIDITY = math.sqrt(10 * (10 + 2 * 938.27208816)) / .299792458 / 1000
PROBES = [[1e-4, 0, 0, 0], [0, 1e-4, 0, 0], [0, 0, 1e-4, 0], [0, 0, 0, 1e-4], [1e-4, -2e-4, -1e-4, 2e-4]]


def analytic(initial):
    state = np.array(initial, dtype=float)
    for _, length, sign in LATTICE:
        for position, slope, plane in [(0, 1, 1), (2, 3, -1)]:
            k = plane * sign * 8 / RIGIDITY
            if k == 0:
                matrix = np.array([[1, length], [0, 1]])
            else:
                w = math.sqrt(abs(k))
                c = math.cos(w * length) if k > 0 else math.cosh(w * length)
                s = (math.sin(w * length) if k > 0 else math.sinh(w * length)) / w
                matrix = np.array([[c, s], [-k * s, c]])
            state[[position, slope]] = matrix @ state[[position, slope]]
    return state


def main(destination):
    elements = [xt.Quadrupole(length=length, k1=sign * 8 / RIGIDITY, model='mat-kick-mat')
                if sign else xt.Drift(length=length, model='expanded') for _, length, sign in LATTICE]
    line = xt.Line(elements=elements, element_names=[name for name, _, _ in LATTICE])
    line.particle_ref = xt.Particles(mass0=938.27208816e6, q0=1, kinetic_energy0=10e6)
    context = xo.ContextCpu()
    context.allow_kernel_compilation = True
    line.build_tracker(_context=context)
    probes, position_error, slope_error = [], 0.0, 0.0
    for initial in PROBES:
        particle = line.particle_ref.copy()
        particle.x, particle.px, particle.y, particle.py = initial
        line.track(particle)
        final = [float(getattr(particle, key)[0]) for key in ['x', 'px', 'y', 'py']]
        difference = np.abs(np.array(final) - analytic(initial))
        position_error = max(position_error, float(np.max(difference[[0, 2]])))
        slope_error = max(slope_error, float(np.max(difference[[1, 3]])))
        probes.append({'initial': initial, 'final': final})
    tolerance = 1e-9
    if not max(position_error, slope_error) < tolerance:
        raise ValueError(f'Independent comparison failed: {position_error}, {slope_error}')
    record = {'status': 'numerically verified', 'version': importlib.metadata.version('xtrack'),
              'dependencies': {name: importlib.metadata.version(name) for name in ['xobjects', 'xdeps', 'numpy']},
              'source': 'scripts/antares/beam-reference.py',
              'scriptSHA256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
              'method': 'Xtrack CPU; expanded drifts; mat-kick-mat quadrupoles; px=px/p0 equals slope at delta=0 in the paraxial comparison.',
              'scope': 'Five lossless, monoenergetic, zero-offset probes. No apertures, errors, self-fields or measurements.',
              'units': ['m', 'rad', 'm', 'rad'], 'energyMeV': 10, 'gradientTm': 8,
              'lattice': LATTICE, 'probes': probes, 'tolerances': {'positionM': tolerance, 'slopeRad': tolerance},
              'maxPositionError': position_error, 'maxSlopeError': slope_error}
    Path(destination).write_text(json.dumps(record, indent=2) + '\n')
    print(f'Independent maximum errors: {position_error:.4e} m; {slope_error:.4e} rad; tolerances {tolerance:.1e} each')


if __name__ == '__main__':
    main(sys.argv[1])

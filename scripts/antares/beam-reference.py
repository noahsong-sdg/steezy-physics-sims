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


def expanded_probes(context):
    """Finite sliced aperture reference; clear probes qualify losses, not wall-intersection timing."""
    steps, aperture, offset = 32, .0015, .0005
    probes = [[.0001, 0, .0001, 0, -.03], [.0002, .001, .0003, -.001, .03],
              [.001, .002, .0002, .001, -.03], [.0001, .004, .0001, .004, .03]]
    elements = [xt.LimitEllipse(a=aperture, b=aperture)]
    boundaries = [0.]
    position = 0.
    for _, length, sign in LATTICE:
        for _ in range(steps):
            h = length / steps
            element = (xt.Quadrupole(length=h, k1=sign * 8 / RIGIDITY,
                       shift_x=offset, model='mat-kick-mat') if sign else xt.Drift(length=h, model='expanded'))
            elements.extend([element, xt.LimitEllipse(a=aperture, b=aperture)])
            position += h
            boundaries.append(position)
    line = xt.Line(elements=elements)
    line.particle_ref = xt.Particles(mass0=938.27208816e6, q0=1, kinetic_energy0=10e6)
    line.build_tracker(_context=context)
    results = []
    for x, xp, y, yp, delta in probes:
        particle = line.particle_ref.copy()
        particle.x, particle.px, particle.y, particle.py, particle.delta = x, xp*(1+delta), y, yp*(1+delta), delta
        line.track(particle)
        survived = bool(particle.state[0] > 0)
        index = int(particle.at_element[0]) // 2
        results.append({'initial':[x,xp,y,yp], 'delta':delta, 'survived':survived,
                        'lossBracketM':None if survived else [boundaries[max(0,index-1)],boundaries[index]],
                        'final':[float(particle.x[0]),float(particle.px[0])/(1+delta),
                                 float(particle.y[0]),float(particle.py[0])/(1+delta)]})
    return {'offsetM':offset, 'apertureM':aperture, 'samplesPerElement':steps,
            'method':'Xtrack shifted mat-kick-mat quadrupoles; expanded drifts; LimitEllipse after each slice; canonical px,py converted to slopes by 1+delta.',
            'scope':'Four deterministic nonzero-momentum-error probes; displaced magnetic centers; circular sampled-aperture survival. Not a distribution-level validation or exact wall-crossing reference.',
            'probes':results}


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
              'maxPositionError': position_error, 'maxSlopeError': slope_error, 'expanded':expanded_probes(context)}
    Path(destination).write_text(json.dumps(record, indent=2) + '\n')
    print(f'Independent maximum errors: {position_error:.4e} m; {slope_error:.4e} rad; tolerances {tolerance:.1e} each')


if __name__ == '__main__':
    main(sys.argv[1])

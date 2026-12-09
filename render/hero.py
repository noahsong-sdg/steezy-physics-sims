"""Hero stills of the apparatus CAD with physics overlays.

  blender -b -P render/hero.py -- --model centrifuge|beam-target [--shot hero|detail] [--samples N] [--preview] [--out PATH]

Reads the cutaway meshes in cad/out/<model>/ (run the cad/*_b123d.py script first) and writes a raw PNG
(default output/hero/<model>-<shot>.png). Finish it with render/post.py.
Overlays are illustrative: plasma and field-line placement show where things are, not computed values.
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import look  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda k, d: argv[argv.index(k) + 1] if k in argv else d
MODEL, SHOT = opt('--model', 'centrifuge'), opt('--shot', 'hero')
SAMPLES, PREVIEW = int(opt('--samples', '256')), '--preview' in argv
ROOT = Path(__file__).resolve().parent.parent
OUT = Path(opt('--out', str(ROOT / 'output' / 'hero' / f'{MODEL}-{SHOT}.png')))
OUT.parent.mkdir(parents=True, exist_ok=True)
random.seed(7)

# CAD frame (machine axis z, up y) -> Blender (machine axis X, up Z).
AXIS_TO_X = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def centrifuge():
    _, spec = look.load_cad('centrifuge', frame=AXIS_TO_X)
    R = spec['modules'][0]['referenceRadiusM']
    L = spec['modules'][0]['referenceLengthM']
    # Plasma column: lithium I 670.8 nm red, brightest on the axis, falling to the liner. Drawn whole inside the cut.
    look.plasma_column('Lithium plasma', L / 2, L * .93, R * .9, (.85, .02, .02), (1.0, .55, .32), 10.0, lights=6, light_w=.35)
    # E x B rotation: short, faint azimuthal streaks, like a long exposure of ions going round.
    trail, _ = look.emissive('Ion streak', (1.0, .70, .50), 5)
    for k in range(48):
        r0, th0, x0 = R * random.uniform(.25, .85), random.uniform(0, math.tau), random.uniform(.06, .94) * L
        sweep = random.uniform(.15, .45)
        pts = [(x0 + .0004 * i, r0 * math.cos(th0 + sweep * i / 15), r0 * math.sin(th0 + sweep * i / 15)) for i in range(16)]
        look.tube_curve(f'Ion streak {k}', pts, .0002, trail)
    # Solenoid field: drawn only where it leaves the machine, flaring past each end.
    field, _ = look.emissive('Field line', (.55, .80, 1.0), 2.2)
    for k in range(10):
        r0, th = R * (.35 + .5 * (k % 4) / 3), math.tau * k / 10 + .2
        for lo, hi in ((-.4 * L, -.07 * L), (1.07 * L, 1.4 * L)):
            pts = []
            for i in range(41):
                x = lo + (hi - lo) * i / 40
                outside = max(0, abs(x - L / 2) - L / 2) / (.35 * L)
                r = r0 * (1 + 2.2 * outside ** 2)
                pts.append((x, r * math.cos(th), r * math.sin(th)))
            look.tube_curve(f'Field line {k}', pts, .00028, field)
    centre = Vector((L / 2, 0, 0))
    look.rig(centre, .9, rim=(-.25, -.85, .75), side=1, length=L)
    if SHOT == 'detail':
        bpy.context.scene.view_settings.exposure = -1.3
        look.camera((L * .67, R * 2.1, R * 1.25), (L * .60, R * 1.18, 0), 85, 3.2)
    else:
        look.camera((L * 1.05, R * 5.0, R * 1.3), (L * .45, 0, -R * .35), 42, 2.8, focus=(L * .55, R * .6, R * .5))


look.reset(samples=SAMPLES, preview=PREVIEW)
if MODEL == 'centrifuge':
    centrifuge()
elif MODEL == 'beam-target':
    import hero_beam  # noqa: E402
    hero_beam.build(SHOT, AXIS_TO_X)
else:
    raise SystemExit(f'Unknown model {MODEL}')

look.save(OUT)
# Image-space hotspots for the gallery labels: model anchors projected through this camera.
anchors = {'beam-target': [('rf-source', (-2.75, 0, -.1)), ('accelerator', (-1.45, 0, -.1)), ('beam', (.2, 0, 0)),
                           ('target', (1.79, -.2, -.15)), ('substrate', (1.9, .25, -.2)), ('neutrons', (1.77, 0, 0))]}
if MODEL in anchors and SHOT == 'hero':
    import json
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    spots = []
    for ident, point in anchors[MODEL]:
        p = world_to_camera_view(sc, sc.camera, Vector(point))
        spots.append({'id': ident, 'xPct': round(100 * p.x, 2), 'yPct': round(100 * (1 - p.y), 2)})
    OUT.with_suffix('.hotspots.json').write_text(json.dumps(spots, indent=1) + '\n')
print('HERO', OUT, flush=True)

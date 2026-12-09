"""Beam-target hero scene for render/hero.py. Overlays are illustrative: they mark where the deuterium plasma,
the beam, the reaction region and the outgoing neutrons are, not computed intensities."""
import math
import random

import bmesh
import bpy
from mathutils import Vector

import look


def build(shot, frame):
    look.load_cad('beam-target', frame=frame)
    random.seed(11)
    sz, face = -2.75, 1.80  # source centre and LiT face along Blender X (m)
    # Deuterium RF plasma: magenta-pink Balmer glow inside the discharge tube.
    # Lower half only: the upper half of the vessel is cut away, so the glow stops at the cut plane.
    plasma = look.plasma_column('D plasma', sz, .82, .26, (1.0, .10, .45), (1.0, .50, .80), 6, lights=3, light_w=6)
    bm = bmesh.new()
    bm.from_mesh(plasma.data)
    bmesh.ops.transform(bm, matrix=plasma.matrix_world, verts=bm.verts)
    cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_outer=True)
    bmesh.ops.edgeloop_fill(bm, edges=[e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    bmesh.ops.transform(bm, matrix=plasma.matrix_world.inverted(), verts=bm.verts)
    bm.to_mesh(plasma.data)
    bm.free()
    # Beam: thin bright core and a soft halo from the extraction electrode to the target face.
    x0, x1 = sz + .35, face - .02
    for r, colour, strength, name in [(.007, (.30, .75, 1.0), 10, 'Beam core'), (.04, (.10, .55, .95), 1.6, 'Beam halo')]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=x1 - x0, location=((x0 + x1) / 2, 0, 0), rotation=(0, math.pi / 2, 0))
        bpy.context.object.data.materials.append(look.emissive(name, colour, strength, volume=r > .02)[0])
    # Reaction region: a soft blue-white glow on the LiT face, with a few fine neutron tracks leaving it.
    # Reaction region: a wide soft halo and a small core; a few short neutron tracks that fade as they leave.
    look.glow_ball('Reaction glow', (face - .02, 0, 0), .28, (.55, .80, 1.0), 14)
    look.glow_ball('Reaction core', (face - .02, 0, 0), .045, (.85, .95, 1.0), 45)
    fades = [look.emissive(f'Neutron {i}', (.80, .92, 1.0), 1.8 * (1 - i / 5))[0] for i in range(5)]
    for k in range(7):
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
        d.x = -abs(d.x)
        start = Vector((face - .02, 0, 0)) + d * .12
        seg = random.uniform(.03, .05)
        for i, mat in enumerate(fades):
            a, b = start + d * seg * i, start + d * seg * (i + 1)
            look.tube_curve(f'Neutron {k}.{i}', [tuple(a), tuple(b)], .0006, mat)
    centre = Vector((-.4, 0, -.1))
    if shot == 'detail':
        look.rig(centre, 3.4, rim=(-.3, .85, .75), rim_energy=1100, side=-1, length=5.2)
    else:
        # Overview: the beamline is long and mostly bright steel, so even fill flattens it. Keep one strong rim
        # and a trace of fill; the glowing source, beam and target carry the picture.
        look.rig(centre, 3.4, rim=(-.2, .8, .9), rim_energy=1700, side=-1, length=5.2, fill=.25)
        bpy.context.scene.view_settings.exposure = -.3
    if shot == 'detail':
        look.camera((1.3, -1.9, 1.25), (1.8, 0, -.08), 50, 2.8, focus=(1.8, 0, 0))
        bpy.context.scene.view_settings.exposure = -1.6
    else:
        look.camera((3.3, -3.9, 1.5), (-.15, 0, -.35), 34, 3.2, focus=(1.0, 0, 0))

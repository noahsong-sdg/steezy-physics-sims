"""Shared hero look for apparatus renders (Blender / Cycles). Imported by render/hero.py.

The look, in short: black void, one hard rim light behind the subject, a dim cool fill, a warm low kicker;
a perspective camera with a long lens and shallow depth of field; materials with fine roughness and bump
variation so highlights break up; AgX High Contrast. Physics overlays (plasma, field lines, beams) are
emissive so they light the hardware around them. Film finish (bloom, vignette, grain) is render/post.py.
"""
import json
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

# name -> base colour, metallic, roughness, noise scale (1/m), bump strength, band scale (0 = none), anisotropy
FINISHES = {
    'Stainless steel':    ((.46, .47, .48), 1.0, .30, 140, .06, 0, 0),
    'Copper':             ((.72, .36, .21), 1.0, .30, 220, .08, 900, .3),
    'Alumina':            ((.60, .58, .53), 0.0, .55, 300, .12, 0, 0),
    'Seal alloy':         ((.22, .23, .24), 0.9, .38, 260, .06, 0, 0),
    'Structural steel':   ((.06, .065, .07), 0.8, .42, 120, .12, 0, 0),
    'Winding insulation': ((.20, .11, .05), 0.0, .50, 300, .10, 0, 0),
    'Ceramic':            ((.60, .58, .53), 0.0, .55, 300, .12, 0, 0),
    'Glass':              ((.80, .92, 1.0), 0.0, .04, 0, 0, 0, 0),
    'LiT':                ((.40, .36, .28), 0.3, .60, 400, .08, 0, 0),
    'Coolant hardware':   ((.05, .08, .075), 0.7, .40, 120, .05, 0, 0),
    'Tungsten':           ((.36, .36, .38), 1.0, .38, 260, .08, 0, .2),
    'Pump housing':       ((.16, .17, .18), 0.7, .34, 180, .08, 0, 0),
    'Porcelain':          ((.26, .08, .04), 0.02, .16, 200, .03, 0, 0),
    'Deck steel':         ((.16, .18, .21), 0.8, .38, 120, .09, 0, 0),
    'Magnet yoke':        ((.08, .17, .30), 0.45, .36, 150, .08, 0, 0),
    'Transformer red':    ((.48, .06, .05), 0.2, .30, 140, .06, 0, 0),
    'Cabinet slate':      ((.14, .16, .19), 0.3, .42, 160, .06, 0, 0),
    'PTFE':               ((.82, .82, .79), 0.0, .45, 220, .06, 0, 0),
    'Resistor green':     ((.08, .34, .16), 0.05, .30, 180, .05, 0, 0),
    'TiT':                ((.72, .48, .14), 0.65, .28, 300, .06, 0, 0),
    'Fiber amber':        ((.88, .44, .06), 0.05, .22, 180, .03, 0, 0),
    'Cable jacket':       ((.025, .025, .028), 0.0, .55, 400, .10, 0, 0),
    'Bench':              ((.035, .037, .04), 0.8, .45, 90, .10, 0, 0),
    # Cut faces, painted as in a technical cutaway so the section reads at a glance.
    'Section':            ((.11, .006, .004), 0.0, .50, 500, .05, 0, 0),
}


def reset(width=1600, height=900, samples=256, preview=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 48 if preview else samples
    sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = 'GPU'
    except Exception:
        sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y = (width // 2, height // 2) if preview else (width, height)
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - High Contrast'
    w = bpy.data.worlds.new('Void')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    return sc


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    section = name.startswith('Section ')
    base, metal, rough, scale, bump_str, bands, aniso = FINISHES.get(name[8:] if section else name, FINISHES['Stainless steel'])
    if section:   # cut face: the part's own colour, darkened and warmed, matte, no texture
        base = (base[0] * .10 + .025, base[1] * .085, base[2] * .08)
        metal, rough, scale, bump_str, bands, aniso = metal * .5, .42, 500, .03, 0, 0
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, Lk = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if 'Anisotropic' in b.inputs:
        b.inputs['Anisotropic'].default_value = aniso
    if name == 'Glass':
        b.inputs['Transmission Weight'].default_value = 1
        return m
    if section or name == 'Section':
        b.inputs['Specular IOR Level'].default_value = .05   # matte paint: no white sheen washing the red to pink
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 10
    Lk.new(tc.outputs['Object'], nz.inputs['Vector'])
    rng = N.new('ShaderNodeMapRange')
    rng.inputs[3].default_value, rng.inputs[4].default_value = rough * .55, rough * 1.5
    Lk.new(nz.outputs['Fac'], rng.inputs[0])
    Lk.new(rng.outputs[0], b.inputs['Roughness'])
    height = nz.outputs['Fac']
    if bands:
        wv = N.new('ShaderNodeTexWave')
        wv.inputs['Scale'].default_value = bands
        wv.inputs['Distortion'].default_value = 1.5
        Lk.new(tc.outputs['Object'], wv.inputs['Vector'])
        mix = N.new('ShaderNodeMath')
        mix.operation = 'ADD'
        Lk.new(nz.outputs['Fac'], mix.inputs[0])
        Lk.new(wv.outputs['Fac'], mix.inputs[1])
        height = mix.outputs[0]
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = bump_str
    bump.inputs['Distance'].default_value = .0004
    Lk.new(height, bump.inputs['Height'])
    Lk.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def emissive(name, colour, strength, volume=False, density=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, Lk = m.node_tree.nodes, m.node_tree.links
    out = N['Material Output']
    N.remove(N['Principled BSDF'])
    if volume:
        v = N.new('ShaderNodeVolumePrincipled')
        v.inputs['Density'].default_value = 0
        v.inputs['Emission Color'].default_value = (*colour, 1)
        v.inputs['Emission Strength'].default_value = strength * density
        Lk.new(v.outputs[0], out.inputs['Volume'])
        return m, v
    e = N.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*colour, 1)
    e.inputs['Strength'].default_value = strength
    Lk.new(e.outputs[0], out.inputs['Surface'])
    return m, e


def load_cad(model, cutaway=True, frame=Matrix.Identity(4)):
    """Import cad/out/<model>/ meshes (mm) as metres under one parent; returns (parent, parts.json)."""
    root = Path(__file__).resolve().parent.parent / 'cad' / 'out' / model
    spec = json.loads((root / 'parts.json').read_text())
    parent = bpy.data.objects.new(model, None)
    bpy.context.collection.objects.link(parent)
    parent.matrix_world = frame
    for part in spec['parts']:
        rel = part['cutawayFile'] if cutaway else part['file']
        if not rel:
            continue
        bpy.ops.wm.stl_import(filepath=str(root / rel), global_scale=.001)
        ob = bpy.context.selected_objects[0]
        ob.name = part['name']
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        anchor = spec['modules'][part['module']]['anchorMM']
        painted = 0
        if rel.startswith('cutaway/'):
            # Faces lying on a cut plane get the section material (slot 1). Mesh units are mm, module-local.
            for f in bm.faces:
                c, n = f.calc_center_median(), f.normal
                for axis, value in spec.get('cutPlanes', []):
                    i = 'xyz'.index(axis)
                    pos = c[i] + (anchor if axis == 'z' else 0)
                    if abs(pos - value) < .05 and abs(n[i]) > .98:
                        f.material_index = 1
                        painted += 1
                        break
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.shade_smooth()
        ob.data.set_sharp_from_angle(angle=0.6)
        ob.data.materials.append(material(part['material']))
        ob.data.materials.append(material('Section ' + part['material']))
        ob.location.z = anchor / 1000
        ob.parent = parent
        ob['componentId'] = part['component']
    return parent, spec


def area(loc, target, energy, size, colour, size_y=None):
    L = bpy.data.objects.new('Light', bpy.data.lights.new('Light', 'AREA'))
    L.data.energy, L.data.color = energy, colour
    L.data.shape = 'RECTANGLE'
    L.data.size, L.data.size_y = size, size_y or size
    L.location = loc
    L.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(L)
    return L


def rig(target, scale, rim=(-.6, .9, .55), rim_energy=900, side=1, length=None, fill=1.0):
    """One hard rim from behind and above, a dim cool fill, a warm low kicker, plus two long strip lights
    parallel to the machine axis (world X) on the camera side (side = sign of camera Y). Polished metal only
    reads as metal when it reflects something bright; the strips put long highlights down every cylinder.
    scale ~ subject size (m); length ~ machine length (m); fill scales every light except the rim, so a
    shot can trade even coverage for deeper shadow."""
    t = Vector(target)
    length = length or scale * 2
    area(t + Vector(rim) * scale * 2.2, t, rim_energy * scale ** 2, scale * .35, (.88, .93, 1.0), scale * 1.6)
    area(t + Vector((.9, .2, .5)) * scale * 2.5, t, 18 * fill * scale ** 2, scale * 1.5, (.70, .80, 1.0))
    area(t + Vector((.4, -.8 * side, -.25)) * scale * 2.0, t, 45 * fill * scale ** 2, scale * .25, (1.0, .84, .70), scale * 1.2)
    for offset, energy in [((0, .35 * side, 1.0), 45), ((0, 1.0 * side, .05), 18)]:
        loc = t + Vector(offset) * scale * 1.6
        L = area(loc, t, energy * fill * scale ** 2, length * 1.3, (.95, .97, 1.0), scale * .035)
        L.rotation_euler = (t - loc).to_track_quat('-Z', 'X').to_euler()   # long side along world X
    # Low edge light from the far side: picks out coil packs, pumps and cables that would sit in shadow.
    area(t + Vector((.15, -.9 * side, -.35)) * scale * 2.2, t, 35 * fill * scale ** 2, scale * .2, (.85, .90, 1.0), scale * 1.4)


def plasma_column(name, centre_x, length, radius, edge, core, strength, lights=5, light_w=3.0):
    """Glowing gas along world X: emission brightest on the axis, falling to zero at the wall, plus a few
    dim point lights inside so the glow spills onto the surrounding hardware."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=radius, depth=length, location=(centre_x, 0, 0), rotation=(0, 1.5707963, 0))
    ob = bpy.context.object
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, Lk = m.node_tree.nodes, m.node_tree.links
    N.remove(N['Principled BSDF'])
    tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ')
    Lk.new(tc.outputs['Object'], sep.inputs[0])
    # Object space: the cylinder axis is local z, so radius = sqrt(x^2 + y^2) / radius_obj.
    rr = N.new('ShaderNodeVectorMath'); rr.operation = 'LENGTH'
    comb = N.new('ShaderNodeCombineXYZ')
    Lk.new(sep.outputs['X'], comb.inputs['X']); Lk.new(sep.outputs['Y'], comb.inputs['Y'])
    Lk.new(comb.outputs[0], rr.inputs[0])
    prof = N.new('ShaderNodeMapRange')        # 1 on axis -> 0 at the wall
    prof.inputs[1].default_value, prof.inputs[2].default_value = 0, radius
    prof.inputs[3].default_value, prof.inputs[4].default_value = 1, 0
    Lk.new(rr.outputs['Value'], prof.inputs[0])
    shape = N.new('ShaderNodeMath'); shape.operation = 'POWER'; shape.inputs[1].default_value = 5.0
    Lk.new(prof.outputs[0], shape.inputs[0])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*edge, 1)
    ramp.color_ramp.elements[1].color = (*core, 1)
    Lk.new(shape.outputs[0], ramp.inputs[0])
    # Filaments: noise stretched along the axis (object z), so the glow breaks into field-aligned strands.
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (5 / radius, 5 / radius, .35 / radius)
    Lk.new(tc.outputs['Object'], mp.inputs['Vector'])
    fil = N.new('ShaderNodeTexNoise'); fil.inputs['Scale'].default_value = 1; fil.inputs['Detail'].default_value = 6
    Lk.new(mp.outputs[0], fil.inputs['Vector'])
    fr = N.new('ShaderNodeMapRange')
    fr.inputs[1].default_value, fr.inputs[2].default_value = .3, .7
    fr.inputs[3].default_value, fr.inputs[4].default_value = .1, 2.4
    Lk.new(fil.outputs['Fac'], fr.inputs[0])
    mod = N.new('ShaderNodeMath'); mod.operation = 'MULTIPLY'
    Lk.new(shape.outputs[0], mod.inputs[0]); Lk.new(fr.outputs[0], mod.inputs[1])
    gain = N.new('ShaderNodeMath'); gain.operation = 'MULTIPLY'; gain.inputs[1].default_value = strength
    Lk.new(mod.outputs[0], gain.inputs[0])
    v = N.new('ShaderNodeVolumePrincipled')
    v.inputs['Density'].default_value = .04
    v.inputs['Color'].default_value = (*edge, 1)
    Lk.new(ramp.outputs['Color'], v.inputs['Emission Color'])
    Lk.new(gain.outputs[0], v.inputs['Emission Strength'])
    Lk.new(v.outputs[0], N['Material Output'].inputs['Volume'])
    ob.data.materials.append(m)
    for i in range(lights):
        x = centre_x - length * .4 + length * .8 * i / max(lights - 1, 1)
        P = bpy.data.objects.new('Plasma light', bpy.data.lights.new('Plasma light', 'POINT'))
        P.data.energy, P.data.color, P.data.shadow_soft_size = light_w, edge, radius * .6
        P.location = (x, 0, 0)
        bpy.context.collection.objects.link(P)
    return ob


def glow_ball(name, loc, radius, colour, strength):
    """Soft spherical glow (volume emission falling off from the centre)."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=loc, segments=48, ring_count=24)
    ob = bpy.context.object
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, Lk = m.node_tree.nodes, m.node_tree.links
    N.remove(N['Principled BSDF'])
    g = N.new('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'
    tc = N.new('ShaderNodeTexCoord')
    sc = N.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = 1 / radius
    Lk.new(tc.outputs['Object'], sc.inputs[0]); Lk.new(sc.outputs[0], g.inputs['Vector'])
    pw = N.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 3
    Lk.new(g.outputs['Fac'], pw.inputs[0])
    mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = strength
    Lk.new(pw.outputs[0], mul.inputs[0])
    v = N.new('ShaderNodeVolumePrincipled')
    v.inputs['Density'].default_value = 0
    v.inputs['Emission Color'].default_value = (*colour, 1)
    Lk.new(mul.outputs[0], v.inputs['Emission Strength'])
    Lk.new(v.outputs[0], N['Material Output'].inputs['Volume'])
    ob.data.materials.append(m)
    return ob


def camera(loc, look, lens, fstop, focus=None):
    cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))
    bpy.context.collection.objects.link(cam)
    cam.location = loc
    cam.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    cam.data.sensor_width = 36
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = (Vector(focus or look) - Vector(loc)).length
    cam.data.dof.aperture_fstop = fstop
    cam.data.clip_start = .005
    bpy.context.scene.camera = cam
    return cam


def tube_curve(name, points, radius, mat):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 2
    sp = cu.splines.new('POLY')
    sp.points.add(len(points) - 1)
    for p, q in zip(sp.points, points):
        p.co = (*q, 1)
    ob = bpy.data.objects.new(name, cu)
    ob.data.materials.append(mat)
    bpy.context.collection.objects.link(ob)
    return ob


def sparkle(name, points, radius, mat):
    """Small emissive spheres instanced on points (ions / hot spots)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in points], [], [])
    host = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(host)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=radius)
    dot = bpy.context.object
    dot.data.materials.append(mat)
    dot.parent = host
    host.instance_type = 'VERTS'
    return host


def save(path):
    sc = bpy.context.scene
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)

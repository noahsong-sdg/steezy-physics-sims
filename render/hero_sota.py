"""Studio Cycles Metal-GPU hero renders (1600x900 AgX High Contrast + film finish)
for all 6 SOTA beam-driven fusion architectures.

Features dramatic 3/4 editorial framing, beam-spread strip lighting (zero blown-out
floor glare), raytraced ShaderNodeBevel catchlights, internal cutaway illumination,
volumetric tapered physics overlays, and render/post.py bloom/vignette/grain directly
to web-assets/renders/sota-<id>.webp (leaving zero bloated PNGs in web-assets/).

Run:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python render/hero_sota.py -- [--samples 96] [gas-target ...]
"""
import math
import random
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import look  # noqa: E402
from hero_beam import IPR_FRAME  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'web-assets' / 'renders'
AXIS_Z = 1.850
ALL_SOTA_IDS = ('gas-target', 'liquid-lit', 'rfq-linac', 'sic-hvps', 'halbach-pm', 'spin-polarized')


def add_obsidian_floor(center_xy=(0.0, 0.0)):
    """Dark satin obsidian studio floor with radial vignette falloff so glowing hardware
    reflects crisply with zero blown-out white glare hotspot."""
    cx, cy = center_xy
    bpy.ops.mesh.primitive_plane_add(size=44.0, location=(cx, cy, -0.002))
    floor = bpy.context.object
    floor.name = 'Obsidian studio floor'
    mat = bpy.data.materials.new('Obsidian studio floor')
    mat.use_nodes = True
    N, Lk = mat.node_tree.nodes, mat.node_tree.links
    bsdf = N['Principled BSDF']
    bsdf.inputs['Metallic'].default_value = 0.14
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = 0.14
        bsdf.inputs['Coat Roughness'].default_value = 0.24

    tc = N.new('ShaderNodeTexCoord')
    # Radial darkening from center -> void black at edges
    dist = N.new('ShaderNodeVectorMath')
    dist.operation = 'DISTANCE'
    dist.inputs[1].default_value = (0.0, 0.0, 0.0)
    Lk.new(tc.outputs['Object'], dist.inputs[0])
    rad = N.new('ShaderNodeMapRange')
    rad.inputs[1].default_value, rad.inputs[2].default_value = 1.5, 9.5
    rad.inputs[3].default_value, rad.inputs[4].default_value = 1.0, 0.04
    rad.clamp = True
    Lk.new(dist.outputs['Value'], rad.inputs[0])

    col = N.new('ShaderNodeMix')
    col.data_type = 'RGBA'
    col.inputs[6].default_value = (0.002, 0.003, 0.005, 1.0)
    col.inputs[7].default_value = (0.011, 0.015, 0.022, 1.0)
    Lk.new(rad.outputs[0], col.inputs[0])
    Lk.new(col.outputs[2], bsdf.inputs['Base Color'])

    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 16.0
    nz.inputs['Detail'].default_value = 8.0
    Lk.new(tc.outputs['Object'], nz.inputs[0])
    mr = N.new('ShaderNodeMapRange')
    mr.inputs[3].default_value, mr.inputs[4].default_value = 0.28, 0.44
    Lk.new(nz.outputs['Fac'], mr.inputs[0])
    Lk.new(mr.outputs[0], bsdf.inputs['Roughness'])

    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.035
    bump.inputs['Distance'].default_value = 0.001
    Lk.new(nz.outputs['Fac'], bump.inputs['Height'])
    Lk.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    floor.data.materials.append(mat)


def add_spread_area(name, loc, target, energy, color, size_x, size_y, spread_deg=68.0):
    data = bpy.data.lights.new(name, type='AREA')
    data.energy = energy
    data.color = color
    data.shape = 'RECTANGLE'
    data.size = size_x
    data.size_y = size_y
    if hasattr(data, 'spread'):
        data.spread = math.radians(spread_deg)
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    return obj


def add_point_light(name, loc, energy, color, radius=0.08):
    data = bpy.data.lights.new(name, type='POINT')
    data.energy = energy
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    return obj


def add_studio_rig(target, span=4.0, key_offset=(2.4, 3.6, 5.6), rim_offset=(-2.8, -5.8, 3.6), warm_pos=(-4.8, 3.6, 2.2), accent_pos=(4.8, -3.0, 3.0)):
    """Directional spread-controlled industrial studio rig calibrated for Cycles power-conserving
    narrow-spread area lights: crisp moody obsidian contrast, zero clipped highlights."""
    tx, ty, tz = target
    kx, ky, kz = key_offset
    rx, ry, rz = rim_offset
    # Focused overhead-front softbox (narrow spread concentrates watts, so energy is calibrated low!)
    add_spread_area('Overhead Key Strip', (tx + kx, ty + ky, tz + kz), target, 340, (1.0, 0.94, 0.87), span * 1.4, span * 0.45, spread_deg=68.0)
    # Crisp rear-top cool cyan rim carving silhouette out of black void
    add_spread_area('Cool Cyan Rim', (tx + rx, ty + ry, tz + rz), target, 540, (0.54, 0.84, 1.0), span * 1.9, span * 0.50, spread_deg=72.0)
    # Warm copper/amber architectural side kicker
    add_spread_area('Warm Side Kicker', warm_pos, target, 210, (1.0, 0.70, 0.42), 2.8, 1.8, spread_deg=72.0)
    # Cool steel detail accent from opposite flank
    add_spread_area('Steel Rim Accent', accent_pos, target, 240, (0.62, 0.88, 1.0), 2.6, 1.6, spread_deg=70.0)
    # Narrow specular highlight strip parallel to beam axis (long metallic highlights down cylinders)
    add_spread_area('Axis Specular Strip', (tx, ty + 4.6, tz + 3.4), target, 120, (0.94, 0.97, 1.0), span * 1.5, 0.24, spread_deg=65.0)


def enhance_sota_materials():
    """Upgrade imported CAD materials with Cycles raytraced micro-bevels and tuned
    industrial albedos so polymer blocks, racks, and cutaway glass read with studio depth."""
    overrides = {
        'PTFE':             ((0.28, 0.29, 0.29), 0.0, 0.50, 0.04),      # borated-PE technical polymer
        'Alumina':          ((0.38, 0.36, 0.33), 0.0, 0.48, 0.06),
        'Cabinet slate':    ((0.048, 0.058, 0.072), 0.45, 0.34, 0.18),  # dark anodized enclosure
        'Transformer red':  ((0.26, 0.028, 0.022), 0.15, 0.24, 0.42),   # deep lacquered crimson enamel
        'Magnet yoke':      ((0.045, 0.120, 0.245), 0.65, 0.26, 0.25),  # machined cobalt gunmetal
        'Stainless steel':  ((0.46, 0.48, 0.50), 1.0, 0.25, 0.0),
        'Copper':           ((0.76, 0.36, 0.18), 1.0, 0.24, 0.0),
        'TiT':              ((0.72, 0.48, 0.14), 0.78, 0.24, 0.0),      # warm brass/gold accent
        'Deck steel':       ((0.085, 0.098, 0.118), 0.85, 0.34, 0.0),
        'Structural steel': ((0.045, 0.050, 0.058), 0.85, 0.38, 0.0),
        'Pump housing':     ((0.11, 0.125, 0.142), 0.78, 0.30, 0.0),
        'Coolant hardware': ((0.05, 0.088, 0.082), 0.72, 0.34, 0.0),
        'Resistor green':   ((0.04, 0.26, 0.13), 0.10, 0.28, 0.22),
    }
    for m in bpy.data.materials:
        if not m.use_nodes or m.name.startswith('Section ') or m.name == 'Obsidian studio floor':
            continue
        N, Lk = m.node_tree.nodes, m.node_tree.links
        bsdf = N.get('Principled BSDF')
        if not bsdf:
            continue
        if m.name == 'Glass':
            # Architectural anti-reflective sight glass: 91% transparent + crisp 9% tinted specular sheen
            out = N['Material Output']
            N.remove(bsdf)
            tr = N.new('ShaderNodeBsdfTransparent')
            tr.inputs['Color'].default_value = (0.90, 0.96, 1.0, 1.0)
            gl = N.new('ShaderNodeBsdfGlossy')
            gl.inputs['Color'].default_value = (0.72, 0.88, 1.0, 1.0)
            gl.inputs['Roughness'].default_value = 0.04
            mix = N.new('ShaderNodeMixShader')
            mix.inputs['Fac'].default_value = 0.03
            Lk.new(tr.outputs[0], mix.inputs[1])
            Lk.new(gl.outputs[0], mix.inputs[2])
            Lk.new(mix.outputs[0], out.inputs['Surface'])
            continue
        if m.name in overrides:
            base, metal, rough, coat = overrides[m.name]
            bsdf.inputs['Base Color'].default_value = (*base, 1.0)
            bsdf.inputs['Metallic'].default_value = metal
            if 'Coat Weight' in bsdf.inputs and coat > 0:
                bsdf.inputs['Coat Weight'].default_value = coat
                bsdf.inputs['Coat Roughness'].default_value = 0.16
            # Update MapRange roughness bounds if present
            for node in N:
                if node.type == 'MAP_RANGE':
                    node.inputs[3].default_value = rough * 0.60
                    node.inputs[4].default_value = rough * 1.40
        # Inject subtle Cycles ShaderNodeBevel into existing Bump normal so every CAD chamfer catches specular rim light
        bevel = N.new('ShaderNodeBevel')
        bevel.samples = 2
        bevel.inputs['Radius'].default_value = 0.0045
        bump = next((n for n in N if n.type == 'BUMP'), None)
        if bump is not None:
            Lk.new(bevel.outputs['Normal'], bump.inputs['Normal'])
        else:
            Lk.new(bevel.outputs['Normal'], bsdf.inputs['Normal'])


def translucent_emissive(name, color, strength, opacity=0.35):
    """Soft translucent glowing shader (never harsh opaque white)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, Lk = m.node_tree.nodes, m.node_tree.links
    out = N['Material Output']
    N.remove(N['Principled BSDF'])
    tr = N.new('ShaderNodeBsdfTransparent')
    em = N.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*color, 1.0)
    em.inputs['Strength'].default_value = strength
    mix = N.new('ShaderNodeMixShader')
    mix.inputs['Fac'].default_value = opacity
    Lk.new(tr.outputs[0], mix.inputs[1])
    Lk.new(em.outputs[0], mix.inputs[2])
    Lk.new(mix.outputs[0], out.inputs['Surface'])
    return m


def add_beam(x0, x1, y=0.0, z=AXIS_Z, core_color=(0.38, 0.92, 1.0), halo_color=(0.08, 0.56, 1.0), r_core=0.011, r_halo=0.032):
    c_mat, _ = look.emissive('BeamCore', core_color, 18.0)
    h_mat = translucent_emissive('BeamHalo', halo_color, 5.5, opacity=0.34)
    pts = [(x0 + (x1 - x0) * i / 16, y, z) for i in range(17)]
    look.tube_curve('Beam core', pts, r_core, c_mat)
    look.tube_curve('Beam halo', pts, r_halo, h_mat)


def add_tapered_neutrons(origin, count=16, r0=0.14, r1=0.62, aniso_sin2=False, color=(0.55, 0.92, 1.0)):
    """Soft tapered translucent energy streaks (replacing hard white sticks)."""
    n_mat = translucent_emissive('NeutronStreak', color, 11.0, opacity=0.45)
    ox, oy, oz = origin
    for k in range(count):
        if aniso_sin2:
            phi = math.tau * k / count + 0.18
            dx = random.uniform(-0.18, 0.18)
            dy = math.cos(phi)
            dz = math.sin(phi)
            d = Vector((dx, dy, dz)).normalized()
            length = random.uniform(0.45, 0.78)
        else:
            d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
            length = random.uniform(r1 * 0.58, r1)
        a = Vector((ox, oy, oz)) + d * r0
        b = a + d * length
        cu = bpy.data.curves.new(f'Neutron {k}', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = 0.0055
        cu.bevel_resolution = 2
        sp = cu.splines.new('POLY')
        sp.points.add(2)
        mid = a.lerp(b, 0.35)
        sp.points[0].co = (*a, 1)
        sp.points[0].radius = 0.25
        sp.points[1].co = (*mid, 1)
        sp.points[1].radius = 1.0
        sp.points[2].co = (*b, 1)
        sp.points[2].radius = 0.05
        ob = bpy.data.objects.new(f'Neutron {k}', cu)
        ob.data.materials.append(n_mat)
        bpy.context.collection.objects.link(ob)


def add_spin_arrow(name, loc, height=0.19, mat=None):
    """Sculpted 3D nuclear spin-vector arrow (shaft + conical arrowhead pointing +Z)."""
    x, y, z = loc
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.007, depth=height * 0.68, location=(x, y, z + height * 0.14))
    shaft = bpy.context.object
    shaft.name = f'{name}_shaft'
    shaft.data.materials.append(mat)
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.022, radius2=0.0, depth=height * 0.38, location=(x, y, z + height * 0.64))
    head = bpy.context.object
    head.name = f'{name}_head'
    head.data.materials.append(mat)


def scene_gas_target():
    look.load_cad('sota-gas-target', cutaway=False, frame=IPR_FRAME)
    enhance_sota_materials()
    add_obsidian_floor((0.0, 0.0))
    random.seed(21)

    add_beam(-2.15, 1.08)
    # Supersonic Mach-3 vertical T2 gas plume with violet-cyan Mach shock diamonds
    plume_mat = translucent_emissive('T2Plume', (0.52, 0.36, 1.0), 14.0, opacity=0.58)
    for k in range(7):
        off_x = -0.09 + k * 0.030
        pts = [
            (0.70 + off_x, 0.0, AXIS_Z + 0.22),
            (0.70 + off_x * 1.35, 0.0, AXIS_Z),
            (0.70 + off_x * 1.85, 0.0, AXIS_Z - 0.24),
        ]
        look.tube_curve(f'T2 jet {k}', pts, 0.009, plume_mat)
    for sz in (AXIS_Z + 0.11, AXIS_Z, AXIS_Z - 0.11):
        look.glow_ball(f'Mach diamond {sz:.2f}', (0.70, 0.0, sz), 0.060, (0.64, 0.42, 1.0), 22)
    # Extended 25 cm axial neutron emission zone
    for gx in (0.56, 0.70, 0.84):
        look.glow_ball(f'Gas reaction {gx}', (gx, 0.0, AXIS_Z), 0.13, (0.40, 0.86, 1.0), 18)
    add_point_light('Plume Interior Light', (0.70, 0.25, AXIS_Z), 12, (0.52, 0.62, 1.0), radius=0.14)
    add_tapered_neutrons((0.70, 0.0, AXIS_Z), count=16, r0=0.16, r1=0.66)
    a_mat, _ = look.emissive('AlphaRay', (1.0, 0.76, 0.22), 11.0)
    look.tube_curve('AAD alpha', [(0.70, 0.0, AXIS_Z), (-0.30, 0.68, AXIS_Z)], 0.006, a_mat)

    add_studio_rig((0.10, 0.0, 1.48), span=3.8, key_offset=(1.8, 3.2, 5.2), rim_offset=(-2.4, -5.4, 3.4), warm_pos=(-4.4, 3.8, 2.1), accent_pos=(4.4, -3.4, 3.0))
    bpy.context.scene.view_settings.exposure = -0.35
    look.camera((-4.10, 6.05, 3.70), (0.15, -0.05, 1.38), 38, 5.2, focus=(0.45, 0.0, 1.78))


def scene_liquid_lit():
    look.load_cad('sota-liquid-lit', cutaway=False, frame=IPR_FRAME)
    enhance_sota_materials()
    add_obsidian_floor((-0.1, 0.0))
    random.seed(22)

    add_beam(-2.05, 0.05)
    # Luminous shimmering curved liquid-lithium waterfall inside viewport
    li_core = translucent_emissive('LiSheet', (0.34, 0.96, 0.90), 9.0, opacity=0.58)
    for k in range(8):
        oy = -0.09 + k * 0.026
        pts = [(-0.04, oy, AXIS_Z + 0.26), (0.04, oy, AXIS_Z), (0.01, oy, AXIS_Z - 0.28)]
        look.tube_curve(f'Li stream {k}', pts, 0.010, li_core)
    look.glow_ball('LiT core', (0.02, 0.0, AXIS_Z), 0.095, (0.76, 0.98, 1.0), 34)
    look.glow_ball('LiT halo', (0.02, 0.0, AXIS_Z), 0.30, (0.20, 0.85, 1.0), 9)
    # Bright internal viewport light illuminating tungsten backplate + chamber walls
    add_point_light('Li Chamber Light', (0.02, 0.18, AXIS_Z), 14, (0.36, 0.92, 1.0), radius=0.12)
    add_tapered_neutrons((0.02, 0.0, AXIS_Z), count=18, r0=0.14, r1=0.68)
    # Warm glowing EM Lorentz induction pump duct + coil spill light underneath
    em_mat, _ = look.emissive('EMGlow', (1.0, 0.44, 0.10), 8.0)
    look.tube_curve('EM duct glow', [(-0.68, -0.78, 0.74), (0.12, -0.78, 0.74)], 0.020, em_mat)
    add_point_light('EM Pump Spill', (-0.28, -0.45, 0.78), 10, (1.0, 0.50, 0.16), radius=0.14)

    add_studio_rig((-0.15, 0.0, 1.48), span=3.4, key_offset=(1.6, 3.0, 5.0), rim_offset=(-2.4, -5.2, 3.2), warm_pos=(-4.2, 3.6, 2.0), accent_pos=(4.0, -3.4, 2.8))
    bpy.context.scene.view_settings.exposure = -0.35
    look.camera((-4.20, 5.85, 3.55), (-0.05, -0.04, 1.38), 39, 5.0, focus=(0.0, 0.0, 1.78))


def scene_rfq_linac():
    look.load_cad('sota-rfq-linac', cutaway=False, frame=IPR_FRAME)
    enhance_sota_materials()
    add_obsidian_floor((0.15, -0.15))
    random.seed(23)

    # Magenta ECRIS plasma + bright CW bunched D+ beam
    look.glow_ball('RFQ ECRIS', (-2.55, 0.0, AXIS_Z), 0.10, (1.0, 0.18, 0.56), 28)
    add_point_light('RFQ ECRIS Spill', (-2.55, 0.25, AXIS_Z), 10, (1.0, 0.22, 0.58), radius=0.10)
    add_beam(-2.55, 2.82, r_core=0.014, r_halo=0.036)
    # Glowing golden RF standing-wave quadrupole field rings + warm copper cavity lights inside cutaway!
    rf_mat = translucent_emissive('RFField', (1.0, 0.58, 0.16), 10.0, opacity=0.62)
    for k in range(8):
        rx = -0.60 + k * 0.10
        pts = [(rx, 0.092 * math.cos(t), AXIS_Z + 0.092 * math.sin(t)) for t in [i * math.tau / 24 for i in range(25)]]
        look.tube_curve(f'RF ring {k}', pts, 0.0055, rf_mat)
    for lx in (-0.55, -0.20, 0.15):
        add_point_light(f'RFQ Cavity Light {lx}', (lx, 0.18, AXIS_Z + 0.03), 10, (1.0, 0.56, 0.18), radius=0.09)
    # RF waveguide power feeds from dark-anodized twin MW racks
    wg_mat = translucent_emissive('RFWaveguide', (1.0, 0.34, 0.20), 9.0, opacity=0.60)
    for cx in (-0.26, 0.82):
        look.tube_curve(f'RF power {cx}', [(cx, -1.25, AXIS_Z), (cx, -0.35, AXIS_Z)], 0.014, wg_mat)

    add_studio_rig((0.15, -0.20, 1.52), span=4.8, key_offset=(-1.8, 3.6, 5.4), rim_offset=(2.8, -5.8, 3.6), warm_pos=(-5.2, 4.2, 2.4), accent_pos=(5.2, -3.8, 3.4))
    bpy.context.scene.view_settings.exposure = -0.32
    # Dramatic diagonal 3/4 editorial angle (no flat side elevation!)
    look.camera((-4.45, 6.70, 3.40), (0.05, -0.10, 1.48), 41, 5.0, focus=(-0.22, 0.0, 1.85))


def scene_sic_hvps():
    look.load_cad('sota-sic-hvps', cutaway=False, frame=IPR_FRAME)
    enhance_sota_materials()
    add_obsidian_floor((0.15, -0.20))
    random.seed(24)

    # Internal compact ECRIS glow + accelerated coaxial beam emerging from pressurized SF6 tank
    look.glow_ball('SF6 ECRIS', (-0.82, 0.0, AXIS_Z), 0.10, (1.0, 0.20, 0.58), 26)
    add_beam(-0.82, 2.35)
    # Warm golden-amber electrostatic grading hoops + jewel-box interior lighting inside acrylic cutaway!
    hv_mat = translucent_emissive('HVGrading', (1.0, 0.64, 0.18), 9.0, opacity=0.55)
    for k in range(6):
        gx = -0.32 + k * 0.22
        pts = [(gx, 0.245 * math.cos(t), AXIS_Z + 0.245 * math.sin(t)) for t in [i * math.tau / 28 for i in range(29)]]
        look.tube_curve(f'Grading glow {k}', pts, 0.005, hv_mat)
    # Interior lights illuminating the chrome +300 kV dome & 12 grading rings
    add_point_light('SF6 Dome Light', (-0.88, 0.34, AXIS_Z + 0.18), 16, (0.58, 0.84, 1.0), radius=0.14)
    add_point_light('SF6 Column Light', (0.28, 0.34, AXIS_Z + 0.05), 14, (1.0, 0.68, 0.28), radius=0.14)
    # Emerald-cyan 100 kHz SiC inverter HF busbar pulse entering tank
    sic_mat = translucent_emissive('SiCPulse', (0.24, 0.96, 0.68), 10.0, opacity=0.68)
    look.tube_curve('SiC feed', [(-0.72, -1.42, AXIS_Z - 0.52), (-0.72, -0.76, AXIS_Z - 0.52)], 0.016, sic_mat)
    add_point_light('SiC Bus Spill', (-0.72, -1.05, AXIS_Z - 0.45), 9, (0.24, 0.96, 0.68), radius=0.12)

    add_studio_rig((0.15, -0.25, 1.55), span=4.2, key_offset=(2.2, 3.4, 5.2), rim_offset=(-2.8, -5.6, 3.6), warm_pos=(-4.8, 4.0, 2.3), accent_pos=(5.0, -3.6, 3.4))
    bpy.context.scene.view_settings.exposure = -0.32
    # Dramatic diagonal 3/4 editorial angle showcasing cutaway interior + pressure dome + exit beamline
    look.camera((4.10, 6.45, 3.35), (0.12, -0.18, 1.48), 41, 5.2, focus=(-0.10, 0.0, 1.85))


def scene_halbach_pm():
    look.load_cad('sota-halbach-pm', cutaway=False, frame=IPR_FRAME)
    enhance_sota_materials()
    add_obsidian_floor((-0.15, 0.08))
    random.seed(25)

    # Intense Balmer-alpha magenta ECR plasma glowing out of 12-wedge SmCo5 Halbach ring!
    look.glow_ball('Halbach ECR', (-1.48, 0.0, AXIS_Z), 0.10, (1.0, 0.16, 0.56), 34)
    add_point_light('Halbach ECR Spill', (-1.48, 0.26, AXIS_Z + 0.04), 14, (1.0, 0.20, 0.58), radius=0.10)
    add_beam(-1.48, 2.08)
    # Translucent cyan magnetic flux streamlines wrapping the Halbach ECRIS & PM quadrupole triplet
    b_mat = translucent_emissive('HalbachFlux', (0.30, 0.90, 1.0), 7.5, opacity=0.48)
    for k in range(8):
        ang = k * math.tau / 8
        pts = [
            (-1.84 + 0.72 * i / 18, 0.265 * math.cos(ang), AXIS_Z + 0.265 * math.sin(ang))
            for i in range(19)
        ]
        look.tube_curve(f'B field {k}', pts, 0.0045, b_mat)
    # Subtle quadrupole bore glow inside the 3 PM Halbach quads
    for qx in (0.45, 0.95, 1.45):
        add_point_light(f'Quad Glow {qx}', (qx, 0.16, AXIS_Z), 5, (0.32, 0.86, 1.0), radius=0.08)
    # Molecular D2+ dump beam peeling off inside permanent-magnet dipole
    mol_mat = translucent_emissive('PMDump', (1.0, 0.48, 0.12), 11.0, opacity=0.70)
    look.tube_curve('D2 dump', [(-0.62, 0.0, AXIS_Z), (-0.34, 0.24, AXIS_Z)], 0.0085, mol_mat)

    add_studio_rig((-0.20, 0.12, 1.48), span=4.2, key_offset=(2.0, 3.4, 5.2), rim_offset=(-2.6, -5.4, 3.4), warm_pos=(-4.8, 4.0, 2.2), accent_pos=(4.8, -3.6, 3.2))
    bpy.context.scene.view_settings.exposure = -0.32
    # Dramatic closer 3/4 angle showcasing the 12-wedge Halbach ring, mini HV deck, and PM quad triplet
    look.camera((3.85, 5.90, 3.25), (-0.18, 0.06, 1.44), 42, 5.0, focus=(-0.55, 0.0, 1.85))


def scene_spin_polarized():
    look.load_cad('sota-spin-polarized', cutaway=False, frame=IPR_FRAME)
    enhance_sota_materials()
    add_obsidian_floor((-0.20, 0.0))
    random.seed(26)

    # Atomic-beam RF dissociator magenta plasma + spin-polarized cyan D+ beam
    look.glow_ball('ABS plasma', (-2.42, 0.0, AXIS_Z), 0.085, (1.0, 0.22, 0.62), 26)
    add_point_light('ABS Spill', (-2.42, 0.22, AXIS_Z), 8, (1.0, 0.24, 0.64), radius=0.10)
    add_beam(-2.42, 1.82, core_color=(0.42, 0.94, 1.0), halo_color=(0.14, 0.66, 1.0))
    # Sculpted 3D golden nuclear spin-vector arrows aligned parallel along the beamline!
    spin_mat, _ = look.emissive('SpinArrow', (1.0, 0.76, 0.18), 8.0)
    for sx in (-1.35, -0.45, 0.35, 1.12, 1.82):
        add_spin_arrow(f'Spin {sx}', (sx, 0.0, AXIS_Z - 0.04), height=0.20, mat=spin_mat)
    # Cryogenic 4 K hyperpolarized target glow (1.5x J=3/2+ resonance boost!)
    look.glow_ball('Polarized core', (1.82, 0.0, AXIS_Z), 0.095, (0.82, 0.98, 1.0), 38)
    look.glow_ball('Polarized halo', (1.82, 0.0, AXIS_Z), 0.28, (0.24, 0.90, 0.86), 10)
    add_point_light('Cryo Target Light', (1.82, 0.26, AXIS_Z), 14, (0.34, 0.94, 0.92), radius=0.14)
    # Translucent equatorial sin^2(theta) neutron emission torus perpendicular to beam axis X!
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.38, minor_radius=0.075, major_segments=64, minor_segments=24,
        location=(1.82, 0.0, AXIS_Z), rotation=(0.0, math.pi / 2, 0.0),
    )
    torus = bpy.context.object
    torus.name = 'Equatorial sin2 shell'
    torus.data.materials.append(translucent_emissive('Sin2Donut', (0.26, 0.96, 0.78), 5.5, opacity=0.20))
    # Delicate tapered radial equatorial neutron streaks
    add_tapered_neutrons((1.82, 0.0, AXIS_Z), count=20, r0=0.16, r1=0.72, aniso_sin2=True, color=(0.38, 0.96, 0.84))

    add_studio_rig((-0.20, 0.0, 1.56), span=4.8, key_offset=(-2.0, 3.6, 5.4), rim_offset=(2.8, -5.8, 3.6), warm_pos=(-5.2, 4.2, 2.4), accent_pos=(5.4, -3.8, 3.4))
    bpy.context.scene.view_settings.exposure = -0.32
    # Dramatic closer 3/4 perspective from cryostat/target side sweeping back down the beamline
    look.camera((-4.25, 6.45, 3.40), (-0.12, 0.0, 1.50), 42, 5.2, focus=(0.85, 0.0, 1.85))


SCENES = {
    'gas-target': scene_gas_target,
    'liquid-lit': scene_liquid_lit,
    'rfq-linac': scene_rfq_linac,
    'sic-hvps': scene_sic_hvps,
    'halbach-pm': scene_halbach_pm,
    'spin-polarized': scene_spin_polarized,
}


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    samples = 96
    targets = []
    i = 0
    while i < len(argv):
        if argv[i] == '--samples' and i + 1 < len(argv):
            samples = int(argv[i + 1])
            i += 2
        else:
            targets.append(argv[i])
            i += 1
    if not targets:
        targets = list(ALL_SOTA_IDS)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='sota-hero-') as tmpdir:
        tmp = Path(tmpdir)
        post_script = str(Path(__file__).resolve().parent / 'post.py')
        venv_py = ROOT / 'cad' / '.venv' / 'bin' / 'python3'
        post_py = str(venv_py) if venv_py.exists() else 'python3'
        for sid in targets:
            look.reset(width=1600, height=900, samples=samples, preview=False)
            SCENES[sid]()
            raw_png = tmp / f'sota-{sid}-raw.png'
            fin_png = tmp / f'sota-{sid}-fin.png'
            out_webp = OUT_DIR / f'sota-{sid}.webp'
            look.save(raw_png)
            subprocess.run([post_py, '-c', f"import sys; sys.path.insert(0, {str(Path(__file__).resolve().parent)!r}); import post; post.finish({str(raw_png)!r}, {str(fin_png)!r}, {str(out_webp)!r}, bloom=0.20, vignette=0.44, grain=0.010)"], check=True)
            print(f'SOTA_HERO {out_webp} ({out_webp.stat().st_size} B)', flush=True)

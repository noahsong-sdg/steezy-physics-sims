"""IPR 14-MeV D-T Accelerator hero scene for render/hero.py (Blender Cycles, AgX).
High-contrast industrial lighting with subtle dark reflective lab floor, dual-tone rim light,
glowing Balmer-alpha ECRIS plasma, D+/D2+/D3+ 90-degree beam separation, optical-fiber glow,
and rotating TiT 14.1-MeV neutron burst."""
import math
import random

import bpy
from mathutils import Matrix, Vector

import look

IPR_FRAME = Matrix((
    (0, 0, 1, 0),
    (-1, 0, 0, 0),
    (0, 1, 0, 0),
    (0, 0, 0, 1),
))


def add_reflective_floor():
    """Subtle dark satin epoxy accelerator-hall floor catching soft hardware & beam reflections."""
    bpy.ops.mesh.primitive_plane_add(size=42.0, location=(1.4, 0.0, -0.002))
    floor = bpy.context.object
    floor.name = 'Hall floor'
    mat = bpy.data.materials.new('Hall epoxy floor')
    mat.use_nodes = True
    N, Lk = mat.node_tree.nodes, mat.node_tree.links
    bsdf = N['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.012, 0.016, 0.024, 1.0)
    bsdf.inputs['Metallic'].default_value = 0.25
    bsdf.inputs['Roughness'].default_value = 0.24
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = 0.35
        bsdf.inputs['Coat Roughness'].default_value = 0.14
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 18.0
    nz.inputs['Detail'].default_value = 6.0
    Lk.new(tc.outputs['Object'], nz.inputs['Vector'])
    mr = N.new('ShaderNodeMapRange')
    mr.inputs[3].default_value, mr.inputs[4].default_value = 0.18, 0.34
    Lk.new(nz.outputs['Fac'], mr.inputs[0])
    Lk.new(mr.outputs[0], bsdf.inputs['Roughness'])
    floor.data.materials.append(mat)


def add_area_light(name, loc, target, energy, color, size_x, size_y):
    data = bpy.data.lights.new(name, type='AREA')
    data.energy = energy
    data.color = color
    data.shape = 'RECTANGLE'
    data.size = size_x
    data.size_y = size_y
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return obj


def build(shot, _frame):
    look.load_cad('beam-target', frame=IPR_FRAME)
    add_reflective_floor()
    random.seed(11)

    axis_z = 2.818
    # 1. ECRIS Balmer-alpha plasma glow
    look.glow_ball('ECRIS plasma core', (-1.40, 1.32, axis_z), 0.095, (1.0, 0.18, 0.56), 28)

    # 2. Pure D+ beam core + volumetric-like soft halo along L-shaped path
    beam_core, _ = look.emissive('Beam core', (0.32, 0.86, 1.0), 18)
    beam_halo, _ = look.emissive('Beam halo', (0.08, 0.54, 1.0), 3.6)
    pts_in = [(-1.40, 1.32 - 0.87 * i / 10, axis_z) for i in range(11)]
    pts_arc = [
        (-0.95 + 0.45 * math.sin(th), 0.45 - 0.45 * math.cos(th), axis_z)
        for th in [-math.pi / 2 + (math.pi / 2) * i / 16 for i in range(17)]
    ]
    pts_main = [(-0.95 + (6.21 + 0.95) * i / 20, 0.0, axis_z) for i in range(21)]
    all_pts = pts_in + pts_arc[1:] + pts_main[1:]
    look.tube_curve('D+ beam core', all_pts, 0.012, beam_core)
    look.tube_curve('D+ beam halo', all_pts, 0.030, beam_halo)

    # 3. Molecular D2+/D3+ ions peeling off inside 90 deg dipole
    mol_mat, _ = look.emissive('Molecular beam', (1.0, 0.48, 0.12), 11)
    mol_pts = [
        (-1.40 + 0.35 * (i / 10) ** 1.3, 0.45 - 0.38 * (i / 10), axis_z)
        for i in range(11)
    ]
    look.tube_curve('D2+ dump ray', mol_pts, 0.009, mol_mat)

    # 4. Rotating TiT 14.1 MeV neutron burst + 150 deg backward associated alpha ray
    look.glow_ball('TiT reaction core', (6.21, 0.0, axis_z), 0.085, (0.78, 0.96, 1.0), 55)
    look.glow_ball('TiT reaction halo', (6.21, 0.0, axis_z), 0.28, (0.28, 0.72, 1.0), 11)
    n_mat, _ = look.emissive('Neutron ray', (0.75, 0.93, 1.0), 9.0)
    for k in range(14):
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
        a = Vector((6.21, 0.0, axis_z)) + d * 0.11
        b = a + d * random.uniform(0.35, 0.72)
        look.tube_curve(f'Neutron {k}', [tuple(a), tuple(b)], 0.0035, n_mat)
    a_mat, _ = look.emissive('Alpha ray', (1.0, 0.80, 0.22), 13.0)
    look.tube_curve('AAD alpha ray', [(6.21, 0.0, axis_z), (6.21 - 1.732, 1.0, axis_z)], 0.007, a_mat)

    # 5. Cinematic 3-point industrial studio lighting (warm key + cool cyan rim + low deck kicker)
    target = (1.35, 0.0, 1.85)
    add_area_light('Overhead Key', (4.5, 7.5, 9.2), target, 6200, (1.0, 0.94, 0.86), 11.0, 4.5)
    add_area_light('Cool Cyan Rim', (-3.5, -8.5, 6.2), target, 4600, (0.58, 0.84, 1.0), 12.0, 3.8)
    add_area_light('Warm Transformer Kicker', (-6.8, 5.0, 2.2), (-2.2, 0.0, 1.6), 1400, (1.0, 0.72, 0.45), 4.5, 3.2)
    add_area_light('Target Rim Accent', (8.8, -3.5, 4.2), (6.2, 0.0, 2.6), 1600, (0.62, 0.88, 1.0), 3.2, 2.8)

    bpy.context.scene.view_settings.exposure = -0.15
    if shot == 'detail':
        look.camera((3.9, 2.8, 3.6), (6.1, 0.0, 2.6), 45, 3.2, focus=(6.1, 0.0, 2.8))
    else:
        look.camera((2.6, 12.2, 4.85), (1.42, 0.0, 1.88), 33, 4.5, focus=(1.0, 0.0, 2.2))

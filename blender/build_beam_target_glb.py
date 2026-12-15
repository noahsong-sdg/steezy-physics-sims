"""Offline Blender: convert the IPR 14-MeV D-T Accelerator CAD into a pickable PBR GLB
and refresh web-assets/renders/manifest.json.

  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python blender/build_beam_target_glb.py

Reads cad/out/beam-target/ (produced by cad/beam_target_b123d.py).
CAD frame: +z along main beamline, +y vertical up from hall floor, +x lateral (ECRIS at -x).
Blender frame: +X along main beamline, +Z vertical up, -Y lateral (right-handed).
glTF Y-up export: +X along main beamline, +Y vertical up, +Z toward ECRIS/front.
"""
import hashlib
import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
CAD = ROOT / 'cad' / 'out' / 'beam-target'
SPEC = json.loads((CAD / 'parts.json').read_text())
GLB = ROOT / 'web-assets' / 'models' / 'beam-target.glb'
MANIFEST = ROOT / 'web-assets' / 'renders' / 'manifest.json'

# Right-handed rotation: CAD (x, y, z) -> Blender (z, -x, y)
# When exported with export_yup=True: glTF (x, y, z) = (z_cad, y_cad, x_cad)
# Wait: Blender (bx, by, bz) -> glTF (bx, bz, -by) = (z_cad, y_cad, x_cad)!
# Verify det([[0,0,1],[-1,0,0],[0,1,0]]) = +1 (right-handed, preserves face winding!).
CAD_TO_BLENDER = Matrix((
    (0, 0, 1, 0),
    (-1, 0, 0, 0),
    (0, 1, 0, 0),
    (0, 0, 0, 1),
))

MATERIALS = {
    'Stainless steel':  ((0.52, 0.56, 0.60, 1.0), 0.90, 0.34),
    'Copper':           ((0.72, 0.34, 0.14, 1.0), 0.92, 0.30),
    'Alumina':          ((0.78, 0.76, 0.71, 1.0), 0.00, 0.48),
    'Porcelain':        ((0.36, 0.14, 0.08, 1.0), 0.02, 0.18),
    'Structural steel': ((0.12, 0.14, 0.17, 1.0), 0.65, 0.52),
    'Deck steel':       ((0.17, 0.20, 0.24, 1.0), 0.58, 0.58),
    'Magnet yoke':      ((0.11, 0.23, 0.37, 1.0), 0.42, 0.44),
    'Transformer red':  ((0.54, 0.09, 0.08, 1.0), 0.20, 0.38),
    'Cabinet slate':    ((0.18, 0.21, 0.25, 1.0), 0.25, 0.48),
    'PTFE':             ((0.74, 0.76, 0.78, 1.0), 0.00, 0.62),
    'Resistor green':   ((0.13, 0.44, 0.24, 1.0), 0.05, 0.36),
    'TiT':              ((0.78, 0.54, 0.16, 1.0), 0.65, 0.30),
    'Coolant hardware': ((0.11, 0.34, 0.32, 1.0), 0.48, 0.38),
    'Pump housing':     ((0.24, 0.27, 0.30, 1.0), 0.70, 0.42),
    'Fiber amber':      ((0.92, 0.54, 0.10, 1.0), 0.05, 0.28),
    'Glass':            ((0.72, 0.88, 0.98, 1.0), 0.00, 0.10),
}

POTENTIAL_KV = {
    'isolation-transformer': 300,
    'hvps': 300,
    'hv-deck': 300,
    'hv-support': 150,
    'bleeder-resistor': 150,
    'ecris': 300,
    'bending-magnet': 300,
    'lebt-bds': 300,
    'lebt-quads': 300,
    'accel-column': 150,
    'mebt-bds': 0,
    'mebt-quads': 0,
    'switching-magnet': 0,
    'tritium-target': 0,
    'vacuum-system': 0,
    'control-system': 150,
    'neutron-diagnostics': 0,
    'beamline-hardware': 0,
}

bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
for name, (colour, metal, rough) in MATERIALS.items():
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = colour
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if name == 'Glass':
        shader.inputs['Alpha'].default_value = 0.38
        mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'HASHED'
    materials[name] = mat

# Merge static meshes per (component, material, animRole) so draw calls stay low & GLB crisp (< 7 MB),
# while real mechanical sub-assemblies (rotor_target, rotor_chiller_fan, actuator_lebt_slit)
# export as dedicated animatable nodes centered on their true physical pivot!
ANIM_ROLES = ('rotor_target', 'rotor_chiller_fan', 'actuator_lebt_slit')
ANIM_PIVOTS_BLENDER = {
    'rotor_target': Vector((6.22, 0.0, 2.818)),
    'rotor_chiller_fan': Vector((-0.96, -0.96, 2.287)),
}
grouped_bms = {}
for part in [p for p in SPEC['parts'] if p.get('web', True)]:
    src_file = part.get('webFile') or part.get('cutawayWebFile')
    if not src_file:
        continue
    bpy.ops.wm.stl_import(filepath=str(CAD / src_file), global_scale=0.001)
    obj = bpy.context.selected_objects[0]
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.scale(bm, vec=obj.scale.copy(), verts=bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.transform(bm, matrix=CAD_TO_BLENDER, verts=bm.verts)
    anim_role = next((r for r in ANIM_ROLES if part['name'].startswith(r)), '')
    key = (part['component'], part['material'], anim_role)
    if key not in grouped_bms:
        grouped_bms[key] = bmesh.new()
    target_bm = grouped_bms[key]
    vert_map = {}
    for v in bm.verts:
        vert_map[v.index] = target_bm.verts.new(v.co)
    for f in bm.faces:
        try:
            target_bm.faces.new([vert_map[v.index] for v in f.verts])
        except ValueError:
            pass
    bm.free()
    mesh_data = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh_data)

objects = []
for (comp, mat_name, anim_role), bm in sorted(grouped_bms.items()):
    if len(bm.verts) == 0:
        bm.free()
        continue
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(4.0), verts=bm.verts, edges=bm.edges, delimit={'NORMAL'})
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if anim_role in ANIM_PIVOTS_BLENDER:
        centre = ANIM_PIVOTS_BLENDER[anim_role].copy()
    else:
        centre = Vector(round(c, 4) for c in sum((v.co for v in bm.verts), Vector()) / len(bm.verts))
    bmesh.ops.translate(bm, verts=bm.verts, vec=-centre)
    suffix = f'__{anim_role}' if anim_role else ''
    mesh_name = f'{comp}__{mat_name.lower().replace(" ", "_")}{suffix}'
    me = bpy.data.meshes.new(mesh_name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(materials.get(mat_name, materials['Stainless steel']))
    obj = bpy.data.objects.new(mesh_name, me)
    bpy.context.collection.objects.link(obj)
    # Collapse excess curved tessellation on heavy sub-meshes while preserving sharp engineering edges
    if len(me.polygons) > 2200:
        mod = obj.modifiers.new('Decimate', 'DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = max(0.28, min(0.55, 2200.0 / len(me.polygons)))
        mod.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=0.62)
    obj.location = centre
    obj['componentId'] = comp
    obj['materialName'] = mat_name
    obj['animRole'] = anim_role
    obj['potentialKV'] = POTENTIAL_KV.get(comp, 0)
    obj['apparatusMode'] = 'beam-target'
    obj['geometryBasis'] = (
        'Parametric CAD reconstructed from S. Vala et al., Fusion Eng. Des. 217 (2025) 115158 '
        '(STEP: cad/out/beam-target/beam-target.step).'
    )
    objects.append(obj)

bpy.ops.object.select_all(action='DESELECT')
for obj in objects:
    obj.select_set(True)
bpy.context.view_layer.update()

GLB.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(GLB),
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_extras=True,
    export_yup=True,
    export_cameras=False,
    export_lights=False,
    export_materials='EXPORT',
    export_normals=True,
    export_texcoords=False,
    export_tangents=False,
    export_animations=False,
)

yup = lambda p: [round(float(p[0]), 6), round(float(p[2]), 6), round(float(-p[1]), 6)]
points = [yup(o.matrix_world @ Vector(c)) for o in objects for c in o.bound_box]
low = [min(p[i] for p in points) for i in range(3)]
high = [max(p[i] for p in points) for i in range(3)]

manifest = json.loads(MANIFEST.read_text())
asset = manifest['assets']['beam-target']
components = sorted({o['componentId'] for o in objects})
regions = ['beam', 'neutrons']
data = GLB.read_bytes()

asset.update({
    'title': 'IPR 14-MeV D–T Accelerator Neutron Generator',
    'caption': (
        '300 kV electrostatic D–T neutron generator (S. Vala et al., Fusion Eng. Des. 217, 2025): '
        '350 kV isolation transformers, 300 kV Cockcroft–Walton HVPS, 7-insulator HV deck with 150/300 kV '
        'corona rings, 2.45 GHz SILHI ECRIS, 90° mass-separating bending magnet, LEBT/MEBT quadrupole '
        'triplets, 4 × 75 kV NEC acceleration tubes, switching magnet, rotating 270 Ci TiT target, '
        '4 × 700 L/s TMP vacuum stations, fiber-isolated controls, and associated-alpha / He-3 / diamond diagnostics.'
    ),
    'modelBounds': {
        'min': low,
        'max': high,
        'center': [(a + b) / 2 for a, b in zip(low, high)],
        'size': [b - a for a, b in zip(low, high)],
    },
    'modelCamera': {
        'position': [4.8, 5.2, -9.8],
        'target': [1.0, 2.1, 0.0],
        'up': [0, 1, 0],
    },
    'componentIds': sorted(set(components) | set(regions)),
    'modelMeshComponentIds': components,
    'modelRegionComponentIds': regions,
    'modelSHA256': hashlib.sha256(data).hexdigest(),
    'scaleLabel': 'Published IPR dimensions (Vala et al. 2025)',
    'geometryLabel': 'Published hall & deck dimensions (Vala et al. 2025)',
    'dimensionSource': 'https://doi.org/10.1016/j.fusengdes.2025.115158',
    'modelSource': 'cad/beam_target_b123d.py',
})
MANIFEST.write_text(json.dumps(manifest, indent=2) + '\n')
print('BEAM_TARGET_GLB', json.dumps({
    'bytes': len(data),
    'nodes': len(objects),
    'components': components,
    'bounds': asset['modelBounds'],
}), flush=True)

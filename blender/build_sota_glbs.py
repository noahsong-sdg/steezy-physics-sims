"""Offline Blender: convert the 6 SOTA beam-driven fusion CAD assemblies into
pickable PBR GLBs (web-assets/models/sota-<id>.glb).

Run:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python blender/build_sota_glbs.py
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python blender/build_sota_glbs.py -- gas-target rfq-linac
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent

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
    'Tungsten':         ((0.34, 0.36, 0.40, 1.0), 0.88, 0.36),
    'Glass':            ((0.70, 0.88, 0.98, 1.0), 0.00, 0.10),
}

ANIM_ROLES = ('rotor_roots', 'rotor_fan', 'actuator_tuner', 'rotor_halbach_trim', 'rotor_cryo')

SOTA_PIVOTS_BLENDER = {
    'gas-target': {
        'rotor_roots': Vector((-0.720, -0.625, 0.440)),
        'rotor_fan': Vector((0.760, -0.920, 1.110)),
    },
    'liquid-lit': {
        'rotor_fan': Vector((0.820, -0.740, 1.390)),
    },
    'rfq-linac': {},
    'sic-hvps': {
        'rotor_fan': Vector((-0.720, -1.480, 2.270)),
    },
    'halbach-pm': {
        'rotor_halbach_trim': Vector((-1.480, 0.0, 1.850)),
    },
    'spin-polarized': {
        'rotor_cryo': Vector((1.820, 0.0, 2.865)),
    },
}

ALL_SOTA_IDS = ('gas-target', 'liquid-lit', 'rfq-linac', 'sic-hvps', 'halbach-pm', 'spin-polarized')


def build_one(sota_id):
    model_name = f'sota-{sota_id}'
    cad_dir = ROOT / 'cad' / 'out' / model_name
    spec = json.loads((cad_dir / 'parts.json').read_text())
    glb_path = ROOT / 'web-assets' / 'models' / f'{model_name}.glb'
    pivots = SOTA_PIVOTS_BLENDER.get(sota_id, {})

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
            shader.inputs['Alpha'].default_value = 0.24
            mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'HASHED'
        materials[name] = mat

    grouped_bms = {}
    for part in [p for p in spec['parts'] if p.get('web', True)]:
        src_file = part.get('webFile') or part.get('file')
        if not src_file:
            continue
        bpy.ops.wm.stl_import(filepath=str(cad_dir / src_file), global_scale=0.001)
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
        if anim_role in pivots:
            centre = pivots[anim_role].copy()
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
        if len(me.polygons) > 1800:
            mod = obj.modifiers.new('Decimate', 'DECIMATE')
            mod.decimate_type = 'COLLAPSE'
            mod.ratio = max(0.32, min(0.60, 1800.0 / len(me.polygons)))
            mod.use_collapse_triangulate = True
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.data.shade_smooth()
        obj.data.set_sharp_from_angle(angle=0.62)
        obj.location = centre
        obj['componentId'] = comp
        obj['materialName'] = mat_name
        obj['animRole'] = anim_role
        obj['apparatusMode'] = model_name
        objects.append(obj)

    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.update()

    glb_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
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
    data = glb_path.read_bytes()
    comps = sorted({o['componentId'] for o in objects})
    print(f'SOTA_GLB {model_name}: {len(data):,} bytes, {len(objects)} meshes, components={comps}', flush=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    targets = argv if argv else list(ALL_SOTA_IDS)
    for sid in targets:
        build_one(sid)

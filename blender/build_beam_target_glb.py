"""Offline Blender: turn the beam-target CAD into the viewer's pickable GLB and refresh its manifest entry.

  blender --background --factory-startup --python blender/build_beam_target_glb.py

Geometry comes from cad/out/beam-target/ (run cad/beam_target_b123d.py first), upper-half cutaway at web
tessellation, so the viewer, the hero renders and the STEP share one model. Layout and scale match the
previous asset, so the stored modelCamera and the numerical overlays stay valid; bounds, component lists
and the SHA are recomputed. Glows (beam, reaction region) stay overlay regions, not meshes.
"""
import hashlib
import json
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
CAD = ROOT / 'cad' / 'out' / 'beam-target'
SPEC = json.loads((CAD / 'parts.json').read_text())
GLB = ROOT / 'web-assets' / 'models' / 'beam-target.glb'
MANIFEST = ROOT / 'web-assets' / 'renders' / 'manifest.json'
AXIS_TO_X = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # CAD beam z -> Blender X, up y -> Z
MATERIALS = {
    'Stainless steel': ((.36, .43, .46, 1), 1, .3), 'Copper': ((.58, .26, .12, 1), 1, .28),
    'Alumina': ((.75, .72, .62, 1), 0, .32), 'Structural steel': ((.045, .065, .06, 1), .8, .4),
    'LiT': ((.50, .39, .22, 1), .35, .36), 'Coolant hardware': ((.14, .27, .24, 1), .65, .26),
    'Glass': ((.8, .92, 1, 1), 0, .04),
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
        shader.inputs['Transmission Weight'].default_value = 1
    materials[name] = mat

shared, objects = {}, []
for part in [p for p in SPEC['parts'] if p.get('web', True)]:  # render-only detail stays out of the GLB
    if not part['cutawayWebFile']:
        continue
    bpy.ops.wm.stl_import(filepath=str(CAD / part['cutawayWebFile']), global_scale=.001)
    obj = bpy.context.selected_objects[0]
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    # The STL importer applies global_scale as an object scale; bake it so origins are in metres.
    bmesh.ops.scale(bm, vec=obj.scale.copy(), verts=bm.verts)
    obj.scale = (1, 1, 1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-9)
    bmesh.ops.transform(bm, matrix=AXIS_TO_X, verts=bm.verts)
    # Round to 0.1 mm so near-zero offsets are written as exact zeros (keeps the GLB round-trip lossless).
    centre = Vector(round(c, 4) for c in sum((v.co for v in bm.verts), Vector()) / len(bm.verts))
    bmesh.ops.translate(bm, verts=bm.verts, vec=-centre)
    bm.to_mesh(obj.data)
    bm.free()
    lo, hi = part['cutawayBoundsMM']
    key = (part['name'], part['material'], round(part['cutawayVolumeMM3'], 0), tuple(round(b - a, 1) for a, b in zip(lo, hi)))
    if key in shared:
        old = obj.data
        obj.data = shared[key]
        bpy.data.meshes.remove(old)
    else:
        obj.data.shade_smooth()
        obj.data.set_sharp_from_angle(angle=0.6)
        obj.data.materials.append(materials[part['material']])
        obj.data.name = part['name']
        shared[key] = obj.data
    obj.name = part['name']
    obj.location = centre
    obj['componentId'] = part['component']
    obj['apparatusMode'] = 'beam-target'
    obj['geometryBasis'] = 'Illustrative; generated from cad/beam_target_b123d.py (STEP: cad/out/beam-target/beam-target.step).'
    objects.append(obj)

bpy.ops.object.select_all(action='DESELECT')
for obj in objects:
    obj.select_set(True)
bpy.context.view_layer.update()
GLB.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', use_selection=True,
    export_apply=True, export_extras=True, export_yup=True, export_cameras=False,
    export_lights=False, export_materials='EXPORT', export_normals=True,
    export_texcoords=False, export_tangents=False, export_animations=False)

yup = lambda p: [round(float(p[0]), 6), round(float(p[2]), 6), round(float(-p[1]), 6)]
points = [yup(o.matrix_world @ Vector(c)) for o in objects for c in o.bound_box]
low = [min(p[i] for p in points) for i in range(3)]
high = [max(p[i] for p in points) for i in range(3)]
manifest = json.loads(MANIFEST.read_text())
asset = manifest['assets']['beam-target']
components = sorted({o['componentId'] for o in objects})
catalog = {h['id'] for h in asset['hotspots']}
data = GLB.read_bytes()
asset.update({'modelBounds': {'min': low, 'max': high, 'center': [(a + b) / 2 for a, b in zip(low, high)],
                              'size': [b - a for a, b in zip(low, high)]},
              'componentIds': sorted(catalog | set(components)), 'modelMeshComponentIds': components,
              'modelRegionComponentIds': sorted(catalog - set(components)),
              'modelSHA256': hashlib.sha256(data).hexdigest(),
              'modelSource': 'cad/beam_target_b123d.py'})
MANIFEST.write_text(json.dumps(manifest, indent=2) + '\n')
print('BEAM_TARGET_GLB', json.dumps({'bytes': len(data), 'nodes': len(objects), 'uniqueMeshes': len(shared), 'components': components}), flush=True)

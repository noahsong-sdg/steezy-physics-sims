"""Offline Blender: turn the centrifuge CAD into the web viewer's assembly GLB.

Geometry comes from cad/out/centrifuge/ (run cad/centrifuge_b123d.py first): the same parts the STEP holds,
so the viewer, the hero renders and the CAD file cannot drift apart. This script only groups the parts into
the nine assembly modules the viewer expects (fuel-assembly.ts), shares repeated fastener meshes, applies
viewer materials and writes the GLB plus its manifest.

Local SI xyz, axial z. Each module keeps its radius-scale and axial anchor so the live assembly follows the
accepted dimensions without stretching bolt heads.
"""
from pathlib import Path
import json
import sys

import bmesh
import bpy
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
OUT.mkdir(parents=True, exist_ok=False)
CAD = Path(__file__).resolve().parent.parent / 'cad' / 'out' / 'centrifuge'
SPEC = json.loads((CAD / 'parts.json').read_text())
BASIS = SPEC['basis'] + ' Generated from cad/centrifuge_b123d.py; STEP: cad/out/centrifuge/centrifuge.step.'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

materials = {}
for name, color, metal, rough in [
    ('Stainless steel', (.36, .43, .46, 1), 1, .3),
    ('Copper', (.58, .26, .12, 1), 1, .28),
    ('Alumina', (.75, .72, .62, 1), 0, .32),
    ('Seal alloy', (.13, .16, .17, 1), .9, .4),
    ('Structural steel', (.045, .065, .06, 1), .8, .4),
]:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    materials[name] = mat

modules = []
for record in SPEC['modules']:
    obj = bpy.data.objects.new(record['name'], None)
    bpy.context.collection.objects.link(obj)
    obj['assemblyModule'] = 1
    for key in ('anchorFraction', 'scaleMode', 'coilPack', 'referenceRadiusM', 'referenceLengthM'):
        obj[key] = record[key]
    modules.append(obj)

shared = {}  # geometry hash -> mesh data, so repeated studs, nuts and washers export once
for part in [p for p in SPEC['parts'] if p.get('web', True)]:  # render-only detail stays out of the GLB
    bpy.ops.wm.stl_import(filepath=str(CAD / part['webFile']), global_scale=.001)
    obj = bpy.context.selected_objects[0]
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    # The STL importer applies global_scale as an object scale; bake it so origins are in metres.
    bmesh.ops.scale(bm, vec=obj.scale.copy(), verts=bm.verts)
    obj.scale = (1, 1, 1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-9)
    # Round to 0.1 mm so near-zero offsets are written as exact zeros (keeps the GLB round-trip lossless).
    centre = Vector(round(c, 4) for c in sum((v.co for v in bm.verts), Vector()) / len(bm.verts))
    bmesh.ops.translate(bm, verts=bm.verts, vec=-centre)
    bm.to_mesh(obj.data)
    bm.free()
    # Repeats in the CAD are translated copies: same name, material, volume and bounding-box size.
    lo, hi = part['boundsMM']
    key = (part['name'], part['material'], round(part['volumeMM3'], 1), tuple(round(b - a, 2) for a, b in zip(lo, hi)))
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
    obj.parent = modules[part['module']]
    obj['componentId'] = part['component']
    obj['renderName'] = part['name']
    obj['materialBasis'] = 'Assumed ' + part['material'].lower() + '; optical finish illustrative'
    obj['geometryBasis'] = BASIS if part['illustrative'] else 'Accepted model radius and length; ' + BASIS

scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
# Author modules at their real reference locations, export their origins as anchors.
for obj in modules:
    obj.location.z = obj['anchorFraction'] * obj['referenceLengthM']
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'centrifuge-assembly.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT / 'centrifuge-assembly.glb'), export_format='GLB',
    export_apply=True, export_extras=True, export_yup=False, export_cameras=False,
    export_lights=False, export_animations=False)
meshes = [o for o in scene.objects if o.type == 'MESH']
records = [{'name': o.name, 'anchorFraction': o['anchorFraction'], 'scaleMode': o['scaleMode']} for o in modules]
(OUT / 'assembly-manifest.json').write_text(json.dumps({'schemaVersion': 1, 'blender': bpy.app.version_string,
    'basis': BASIS, 'coordinateSystem': 'SI xyz, axial z', 'modules': records,
    'meshes': len(meshes), 'uniqueMeshes': len(shared)}, indent=2) + '\n')
print('FUEL_ASSEMBLY', json.dumps({'modules': len(modules), 'meshes': len(meshes), 'uniqueMeshes': len(shared)}), flush=True)

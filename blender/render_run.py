"""Render exported calculated snapshots in an existing apparatus scene.

Usage: blender -b SCENE.blend --python blender/render_run.py -- RUN.json FRESH_DIR
"""
import json
import math
from pathlib import Path
import sys
import bpy

run_path, output_path = sys.argv[sys.argv.index('--') + 1:]
sys.path.insert(0, str(Path(__file__).parent))
from render_run_data import read_run
run = read_run(run_path)
out = Path(output_path)
out.mkdir(parents=True, exist_ok=False)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.use_denoising = True
scene.render.threads_mode = 'FIXED'
scene.render.threads = 2
scene.render.use_persistent_data = False
scene.render.resolution_x = 640
scene.render.resolution_y = 360
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.fps = round(run['fps'])

def emission(name, color):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.clear()
    shader = nodes.new('ShaderNodeEmission')
    shader.inputs['Color'].default_value = (*color, 1)
    shader.inputs['Strength'].default_value = 2
    output = nodes.new('ShaderNodeOutputMaterial')
    material.node_tree.links.new(shader.outputs[0], output.inputs['Surface'])
    return material

ion_material = emission('Weighted incident ions', (.2, .7, 1))
neutron_material = emission('Weighted neutron source', (1, .65, .2))
text_material = emission('Run readout', (.65, .75, .85))

def markers(name, count, material, radius):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=radius)
    seed = bpy.context.object
    seed.name = name + ' 0'
    seed.data.materials.append(material)
    objects = [seed]
    for index in range(1, count):
        obj = bpy.data.objects.new(f'{name} {index}', seed.data)
        scene.collection.objects.link(obj)
        objects.append(obj)
    return objects

ions = markers('Ion marker', 96, ion_material, .016)
neutrons = markers('Neutron marker', 64, neutron_material, .019)
label_curve = bpy.data.curves.new('Calculated run readout', 'FONT')
label_curve.size = .115
label_curve.space_line = 1.2
label = bpy.data.objects.new('Calculated run readout', label_curve)
scene.collection.objects.link(label)
label.parent = scene.camera
label.location = (-scene.camera.data.ortho_scale * .47, -1.36, -2)
label.data.materials.append(text_material)
film = bpy.data.objects['LiT layer - exaggerated thickness']
film_material = film.active_material.copy()
film.active_material = film_material
shader = film_material.node_tree.nodes.get('Principled BSDF')
records = []
for state in run['frames']:
    index = state['frame']
    radius = .2 * math.sqrt(state['areaM2'] / .1)
    for i, obj in enumerate(ions):
        obj.hide_render = i >= state['beamMarkers']
        phase = (index / run['fps'] * .7 + i / 96) % 1
        angle = i * math.pi * (3 - math.sqrt(5))
        disk = radius * math.sqrt((i + .5) / 96)
        obj.location = (-.4425 + 1.8875 * phase, disk * math.cos(angle), disk * math.sin(angle))
    for i, obj in enumerate(neutrons):
        obj.hide_render = i >= state['neutronMarkers']
        sample = run['neutronSamples'][i]
        distance = ((index / run['fps'] * .5 + i / 64) % 1) * 2
        birth = (1.445, radius * sample['birth'][0], radius * sample['birth'][1])
        obj.location = tuple(birth[j] + sample['direction'][j] * distance for j in range(3))
    temperature = max(state['temperatureK'])
    low, high = run['temperatureScaleK']
    fraction = max(0, min(1, (temperature - low) / (high - low)))
    shader.inputs['Base Color'].default_value = (.15 + .7 * fraction, .26 - .15 * fraction, .4 - .34 * fraction, 1)
    label_curve.body = (f"CALCULATED RUN   t = {state['timeS']:.2f} s   BEAM {'ON' if state['beamOn'] else 'OFF'}\n"
                        f"Neutrons {state['neutronRateS']:.3e} /s   Target max {temperature:.2f} K\n"
                        'Weighted markers | slowed flight | false-colour temperature')
    bpy.context.view_layer.update()
    scene.render.filepath = str(out / f'frame{index:04d}.png')
    bpy.ops.render.render(write_still=True)
    records.append({key: state[key] for key in ('frame', 'sampleIndex', 'timeS', 'beamOn', 'neutronRateS', 'beamMarkers', 'neutronMarkers')})
(out / 'render-evidence.json').write_text(json.dumps({'run': str(Path(run_path).resolve()), 'scope': run['scope'], 'frames': records}, indent=2) + '\n')

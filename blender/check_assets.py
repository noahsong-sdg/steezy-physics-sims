"""Structural artifact checks for shipped hardware GLB assets."""
import json
from pathlib import Path
import struct

fuel = Path('web-assets/models/centrifuge-assembly.glb').read_bytes()
assert struct.unpack_from('<III', fuel) == (0x46546c67, 2, len(fuel))
size, kind = struct.unpack_from('<II', fuel, 12)
assert kind == 0x4e4f534a
assembly = json.loads(fuel[20:20+size])
assert not assembly.get('cameras') and not assembly.get('animations')
modules = [n for n in assembly['nodes'] if n.get('extras', {}).get('assemblyModule')]
assert len(modules) == 9
contexts = [n for n in assembly['nodes'] if n.get('extras', {}).get('viewContext')]
assert not contexts, 'Laboratory context must not enter the hardware asset'
used = {index for mesh in assembly['meshes'] for primitive in mesh['primitives']
        for index in [*primitive['attributes'].values(), primitive['indices']]}
assert used == set(range(len(assembly['accessors']))), 'Unused geometry remains in the hardware asset'
assert sum(bool(n['extras'].get('coilPack')) for n in modules) == 4
for node in assembly['nodes']:
    if 'mesh' in node:
        assert all(key in node['extras'] for key in ['componentId', 'renderName', 'materialBasis', 'geometryBasis'])
print('Authored centrifuge: nine SI hardware modules; no laboratory context')

import test from 'node:test';
import assert from 'node:assert/strict';
import { DataTexture, Raycaster, Vector3, PerspectiveCamera } from 'three';
import { buildAntaresAssembly, projectAntaresAnchor } from '../src/antares-scene.js';
test('assembly and particle modes expose the selected scale without hidden reactor picks', () => {
  const model = buildAntaresAssembly();
  assert.equal(model.groups.size, 7);
  model.view('particle', false, true);
  assert.ok([...model.groups.values()].every((g) => !g.visible));
  const particle = model.particle;
  assert.ok(particle.visible);
  model.view('assembly', false, true);
  assert.ok(!particle.visible);
  assert.ok([...model.groups.values()].every((g) => g.visible));
});
test('particle cutaway opens toward the initial camera and faces share its shell boundaries', () => {
  const model = buildAntaresAssembly();
  const particle = model.particle;
  // The particle is the last root group; cover belongs to the shield group.
  assert.equal(particle.children.length, 13);
  const sphere = particle.children[0] as import('three').Mesh<import('three').SphereGeometry>;
  assert.equal(sphere.geometry.parameters.phiStart, Math.PI);
  assert.equal(sphere.geometry.parameters.phiLength, 1.5 * Math.PI);
  for (const child of particle.children) {
    const mesh = child as import('three').Mesh;
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++)
      assert.ok(
        Number.isFinite(position.getX(i)) &&
          Number.isFinite(position.getY(i)) &&
          Number.isFinite(position.getZ(i)),
      );
  }
});

test('camera framing contains every bounding corner in portrait and landscape', async () => {
  const T = await import('three');
  const { fitAntaresCamera } = await import('../src/antares-scene.js');
  const model = buildAntaresAssembly();
  for (const mode of ['assembly', 'particle'] as const)
    for (const aspect of [0.5, 0.97, 1.9]) {
      const bounds =
        mode === 'particle'
          ? new T.Box3().setFromObject(model.particle)
          : new T.Box3().setFromObject(model.root);
      const fit = fitAntaresCamera(bounds, aspect, mode),
        camera = new T.PerspectiveCamera(38, aspect, 0.1, 100);
      camera.position.copy(fit.position);
      camera.lookAt(fit.target);
      camera.updateMatrixWorld();
      for (const x of [bounds.min.x, bounds.max.x])
        for (const y of [bounds.min.y, bounds.max.y])
          for (const z of [bounds.min.z, bounds.max.z]) {
            const p = new T.Vector3(x, y, z).project(camera);
            assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z > -1 && p.z < 1);
          }
    }
});

test('closed and cutaway shields retain the same wall thickness and open axial bore', async () => {
  const T = await import('three'),
    model = buildAntaresAssembly();
  model.root.updateMatrixWorld(true);
  const wall = (name: string) => model.picks.find((mesh) => mesh.name === name)!;
  const closed = wall('shield-closed-wall'),
    cutaway = wall('shield-cutaway-wall');
  const ray = (mesh: typeof closed, origin: number[], direction: number[], far = 10) => {
    const hits = new T.Raycaster(
      new T.Vector3(...origin),
      new T.Vector3(...direction),
      0,
      far,
    ).intersectObject(mesh);
    return hits.filter((hit, i) => i === 0 || Math.abs(hit.distance - hits[i - 1].distance) > 1e-5);
  };
  for (const mesh of [closed, cutaway]) {
    const surfaces = ray(mesh, [-2, 0, 0], [1, 0, 0], 0.9);
    assert.equal(surfaces.length, 2);
    assert.ok(Math.abs(surfaces[0].point.x + 1.462) < 0.002);
    assert.ok(Math.abs(surfaces[1].point.x + 1.348) < 0.002);
    const end = ray(mesh, [-1.4, 0, -3], [0, 0, 1]);
    assert.equal(end.length, 2);
    assert.ok(Math.abs(end[0].point.z + 1.962) < 0.002);
    assert.equal(ray(mesh, [0, 0, -3], [0, 0, 1]).length, 0);
    assert.equal(model.componentIds.get(mesh), 'shield');
    assert.ok(model.picks.includes(mesh));
  }
  assert.equal(ray(closed, [2, 0, 0], [-1, 0, 0], 0.9).length, 2);
  assert.equal(ray(cutaway, [2, 0, 0], [-1, 0, 0], 0.9).length, 0);
});

test('cutaway picks expose the interior while closed inspection picks the shield', async () => {
  const T = await import('three'),
    model = buildAntaresAssembly();
  for (const cutaway of [false, true]) {
    model.view('assembly', false, cutaway);
    model.root.updateMatrixWorld(true);
    const hits = new T.Raycaster(new T.Vector3(2, 0, 0), new T.Vector3(-1, 0, 0)).intersectObjects(
      model.picks,
    );
    const hit = hits.find((hit) => hit.object.visible && hit.object.parent?.visible)!;
    assert.equal(model.componentIds.get(hit.object), cutaway ? 'drums' : 'shield');
    const walls = model.picks.filter(
      (mesh) => mesh.name === 'shield-cutaway-wall' || mesh.name === 'shield-closed-wall',
    );
    assert.equal(walls.filter((mesh) => mesh.visible).length, 1);
  }
});

test('label anchors identify component surfaces and follow separated components', async () => {
  const T = await import('three'),
    model = buildAntaresAssembly();
  model.view('assembly', false, true);
  model.root.updateMatrixWorld(true);
  for (const [id, anchor] of Object.entries(model.labelAnchors)) {
    const normal = ['exchanger', 'cycle', 'power'].includes(id)
      ? new T.Vector3(1, 0, 0)
      : new T.Vector3(0, 0, -1);
    const surfaces = model.picks.filter(
      (mesh) => mesh.visible && model.componentIds.get(mesh) === id,
    );
    const hit = new T.Raycaster(
      anchor.clone().addScaledVector(normal, 0.2),
      normal.clone().negate(),
      0,
      0.3,
    ).intersectObjects(surfaces)[0];
    assert.ok(hit, `${id} anchor must identify a visible surface`);
    assert.ok(Math.abs(hit.distance - 0.2) < 0.015, `${id} anchor must lie on its component`);
  }
  model.view('assembly', true, true);
  model.root.updateMatrixWorld(true);
  for (const [id, group] of model.groups) {
    const anchor = model.labelAnchors[id],
      world = group.localToWorld(anchor.clone());
    assert.ok(Math.abs(world.x - anchor.x - group.position.x) < 1e-8);
    assert.equal(world.y, anchor.y);
    assert.equal(world.z, anchor.z);
  }
});

test('assembly surfaces cast and receive self shadows in each inspection state', () => {
  const model = buildAntaresAssembly();
  for (const cutaway of [false, true]) {
    model.view('assembly', false, cutaway);
    for (const mesh of model.picks.filter((mesh) => mesh.visible)) {
      assert.equal(mesh.castShadow, true);
      assert.equal(mesh.receiveShadow, true);
      assert.ok(model.componentIds.has(mesh));
    }
  }
  model.select('power');
  for (const mesh of model.picks) {
    assert.equal(
      mesh.material.emissive.getHex(),
      model.componentIds.get(mesh) === 'power' ? 0x614321 : 0,
    );
  }
});

test('mechanical joints retain component ownership and a bounded inspection mesh', () => {
  const model = buildAntaresAssembly();
  for (const [name, id] of [
    ['shield-fastener-washers', 'shield'],
    ['cycle-fastener-washers', 'cycle'],
    ['cycle-housing-ribs', 'cycle'],
    ['cycle-end-bells', 'cycle'],
    ['cycle-housing-joints', 'cycle'],
  ]) {
    const mesh = model.picks.find((item) => item.name === name)!;
    assert.ok(mesh);
    assert.equal(model.componentIds.get(mesh), id);
    assert.equal(mesh.parent, model.groups.get(id as 'shield' | 'cycle'));
    const position = mesh.geometry.getAttribute('position'),
      normal = mesh.geometry.getAttribute('normal');
    for (let i = 0; i < position.count; i++)
      for (const axis of ['getX', 'getY', 'getZ'] as const) {
        assert.ok(Number.isFinite(position[axis](i)));
        assert.ok(Number.isFinite(normal[axis](i)));
      }
  }
  assert.ok(model.picks.length <= 160, 'Repeated joint surfaces must share draw objects');
  const triangles = model.picks.reduce(
    (count, mesh) =>
      count + (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3,
    0,
  );
  assert.ok(triangles < 50_000, 'Mechanical detail must stay within the triangle limit');
  model.select('cycle');
  for (const mesh of model.picks.filter((item) => item.name.startsWith('cycle-')))
    assert.equal(mesh.material.emissive.getHex(), 0x614321);
});

test('machined surfaces share a bounded repeatable map without changing other material classes', () => {
  const first = buildAntaresAssembly(),
    second = buildAntaresAssembly();
  const metals = first.picks.filter((mesh) => mesh.material.metalness === 1);
  const surface = metals[0].material.roughnessMap!;
  assert.ok(surface instanceof DataTexture);
  assert.ok(
    metals.every(
      (mesh) => mesh.material.roughnessMap === surface && mesh.material.bumpMap === surface,
    ),
  );
  assert.ok(
    first.picks
      .filter((mesh) => mesh.material.metalness !== 1)
      .every((mesh) => mesh.material.roughnessMap === null && mesh.material.bumpMap === null),
  );
  assert.equal(surface.image.width, 128);
  assert.equal(surface.image.height, 128);
  assert.equal(surface.generateMipmaps, true);
  const bytes = surface.image.data! as Uint8Array;
  const green = Array.from({ length: 128 * 128 }, (_, i) => bytes[i * 4 + 1]);
  assert.ok(Math.min(...green) > 180 && Math.max(...green) < 245);
  assert.ok(Math.max(...green) - Math.min(...green) > 20);
  const other = second.picks.find((mesh) => mesh.material.metalness === 1)!.material.roughnessMap!;
  assert.ok(other instanceof DataTexture);
  assert.deepEqual(surface.image.data, other.image.data);
});

test('curved shield surfaces have continuous normals while end faces stay flat', () => {
  const model = buildAntaresAssembly();
  for (const name of ['shield-closed-wall', 'shield-cutaway-wall']) {
    const mesh = model.picks.find((mesh) => mesh.name === name)!,
      positions = mesh.geometry.getAttribute('position'),
      normals = mesh.geometry.getAttribute('normal');
    const shared = new Map<string, number[]>();
    let comparisons = 0,
      flatEnds = 0;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i),
        y = positions.getY(i),
        normal = [normals.getX(i), normals.getY(i), normals.getZ(i)];
      if (Math.abs(normal[2]) > 0.99) flatEnds++;
      if (
        Math.abs(normal[2]) > 0.2 ||
        Math.abs((normal[0] * x + normal[1] * y) / Math.hypot(x, y)) < 0.98
      )
        continue;
      const key = [x, y, positions.getZ(i)].join(','),
        previous = shared.get(key);
      if (previous) {
        comparisons++;
        assert.ok(
          Math.hypot(...normal.map((value, j) => value - previous[j])) < 1e-6,
          `${name}: curved wall normals must agree at shared vertices`,
        );
      } else shared.set(key, normal);
    }
    assert.ok(comparisons > 100);
    assert.ok(flatEnds > 100);
  }
});

test('socket heads have recessed centers and face out of their component joints', () => {
  const model = buildAntaresAssembly();
  model.root.updateMatrixWorld(true);
  const bolts = model.picks.filter((mesh) => mesh.name.endsWith('-socket-head'));
  assert.equal(bolts.length, 64);
  for (const bolt of bolts) {
    const shield = bolt.name === 'shield-socket-head',
      radius = shield ? 0.045 : 0.035,
      depth = shield ? 0.065 : 0.12;
    assert.equal(model.componentIds.get(bolt), shield ? 'shield' : 'cycle');
    const direction = new Vector3(0, 1, 0).transformDirection(bolt.matrixWorld);
    const outward = shield
      ? new Vector3(0, 0, Math.sign(bolt.position.z))
      : new Vector3(Math.sign(bolt.position.x - 3), 0, 0);
    assert.ok(direction.dot(outward) > 0.999);
    const hit = (x: number) => {
      const origin = bolt.localToWorld(new Vector3(x, depth * 2, 0));
      return new Raycaster(origin, direction.clone().negate()).intersectObject(bolt, false)[0];
    };
    const center = hit(0),
      rim = hit(radius * 0.7);
    assert.ok(center && rim);
    assert.ok(
      center.distance - rim.distance > depth * 0.4,
      'The socket center must be below the surrounding face',
    );
    assert.ok(Math.abs(bolt.worldToLocal(center.point.clone()).y) < 1e-7);
  }
});

test('leaders distinguish shielded anchors from visible cutaway surfaces', () => {
  const model = buildAntaresAssembly(),
    camera = new PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(7, 5, -8);
  camera.lookAt(0.6, 0, 0.6);
  camera.updateMatrixWorld(true);
  model.view('assembly', false, false);
  assert.equal(projectAntaresAnchor(model, camera, 'pipes').internal, true);
  assert.equal(projectAntaresAnchor(model, camera, 'cycle').internal, false);
  model.view('assembly', false, true);
  assert.equal(projectAntaresAnchor(model, camera, 'pipes').internal, false);
  model.view('atoms', false, true);
  assert.equal(projectAntaresAnchor(model, camera, 'pipes').visible, false);
});

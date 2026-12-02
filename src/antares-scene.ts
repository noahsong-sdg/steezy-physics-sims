import { metalStudioEnvironment } from './metal-studio-environment.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { TRISO_LAYERS, flowFrame, type TrisoLayerId } from './antares-learning.js';
import { CYCLE_PARTS, type CyclePart } from './antares-equations.js';
import type { AntaresComponentId } from './antares-lessons.js';
import { buildSicSnapshots, type SicSnapshots } from './antares-atoms.js';
export type AntaresView = 'assembly' | 'particle' | 'atoms';
/** Fit the corners of each part. One box around all parts leaves too much empty space. */
export function fitAntaresCamera(
  bounds: T.Box3,
  aspect: number,
  mode: AntaresView,
  parts: T.Box3[] = [bounds],
) {
  if (bounds.isEmpty() || !Number.isFinite(aspect) || aspect <= 0)
    throw new RangeError('Visible bounds and a positive aspect ratio are required.');
  const target = bounds.getCenter(new T.Vector3()),
    direction = (
      mode === 'assembly' ? new T.Vector3(7, 5, -8) : new T.Vector3(3.4, 2.1, 4.2)
    ).normalize();
  const right = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), direction).normalize();
  const up = new T.Vector3().crossVectors(direction, right).normalize();
  const tanY = Math.tan(T.MathUtils.degToRad(19)),
    tanX = tanY * aspect;
  let left = -Infinity,
    rightEdge = -Infinity,
    bottom = -Infinity,
    top = -Infinity;
  for (const { min, max } of parts)
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y])
        for (const z of [min.z, max.z]) {
          const offset = new T.Vector3(x, y, z).sub(target),
            depth = offset.dot(direction);
          const u = offset.dot(right),
            v = offset.dot(up);
          left = Math.max(left, depth * tanX - u);
          rightEdge = Math.max(rightEdge, depth * tanX + u);
          bottom = Math.max(bottom, depth * tanY - v);
          top = Math.max(top, depth * tanY + v);
        }
  // Give opposite edges equal margins. Leave more space around the assembly for its label.
  target.addScaledVector(right, (rightEdge - left) / 2).addScaledVector(up, (top - bottom) / 2);
  const distance = Math.max((left + rightEdge) / (2 * tanX), (bottom + top) / (2 * tanY));
  return {
    target,
    position: target
      .clone()
      .addScaledVector(direction, distance * (mode === 'assembly' ? 1.32 : 1.1)),
  };
}
/** Drawing coordinates are illustrative. They do not specify reactor dimensions. */
export function buildAntaresAssembly() {
  const root = new T.Group(),
    groups = new Map<AntaresComponentId, T.Group>(),
    picks: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
  const componentIds = new Map<T.Object3D, AntaresComponentId>(),
    layerIds = new Map<T.Object3D, TrisoLayerId>();
  const finishes = {
    metal: 0xaab0b5,
    housing: 0x555d64,
    graphite: 0x343638,
    copper: 0x7c644c,
    gold: 0x9a8868,
    dark: 0x363b42,
  };
  // One repeatable surface map gives machined metal small roughness and normal changes.
  const surfaceData = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const grain = ((x * 37 + y * 17 + x * y * 13) % 29) / 28;
      const value = Math.round(217 + 14 * Math.sin((y * Math.PI) / 4) + 5 * (grain - 0.5));
      const i = (y * 128 + x) * 4;
      surfaceData[i] = surfaceData[i + 1] = surfaceData[i + 2] = value;
      surfaceData[i + 3] = 255;
    }
  const machined = new T.DataTexture(surfaceData, 128, 128, T.RGBAFormat);
  machined.wrapS = machined.wrapT = T.RepeatWrapping;
  machined.repeat.set(1, 4);
  machined.magFilter = T.LinearFilter;
  machined.minFilter = T.LinearMipmapLinearFilter;
  machined.generateMipmaps = true;
  machined.needsUpdate = true;
  function part(
    id: AntaresComponentId,
    g: T.BufferGeometry,
    color: number,
    p: [number, number, number],
  ) {
    let group = groups.get(id);
    if (!group) {
      group = new T.Group();
      groups.set(id, group);
      root.add(group);
    }
    const isMetal = color !== finishes.graphite && color !== finishes.dark;
    const mesh = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color,
        roughness:
          color === finishes.graphite
            ? 0.78
            : color === finishes.dark
              ? 0.48
              : color === finishes.housing
                ? 0.38
                : 0.28,
        metalness: color === finishes.graphite ? 0.05 : color === finishes.dark ? 0.55 : 1,
        roughnessMap: isMetal ? machined : null,
        bumpMap: isMetal ? machined : null,
        bumpScale: 0.00025,
        side: T.DoubleSide,
      }),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(...p);
    componentIds.set(mesh, id);
    group.add(mesh);
    picks.push(mesh);
    return mesh;
  }
  function wall(outer: number, inner: number, depth: number, cutaway = false) {
    const section = new T.Shape();
    if (cutaway) {
      section.absarc(0, 0, outer, Math.PI / 2, Math.PI * 1.9, false);
      section.absarc(0, 0, inner, Math.PI * 1.9, Math.PI / 2, true);
      section.closePath();
    } else {
      section.absarc(0, 0, outer, 0, Math.PI * 2, false);
      const hole = new T.Path();
      hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
      section.holes.push(hole);
    }
    return toCreasedNormals(
      new T.ExtrudeGeometry(section, {
        depth,
        steps: 1,
        curveSegments: 48,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 2,
      }),
      Math.PI / 6,
    );
  }
  function detail(
    id: AntaresComponentId,
    geometries: T.BufferGeometry[],
    color: number,
    name: string,
  ) {
    const mesh = part(id, mergeGeometries(geometries), color, [0, 0, 0]);
    mesh.name = name;
    for (const geometry of geometries) geometry.dispose();
    return mesh;
  }
  function washer(outer: number, inner: number) {
    return new T.LatheGeometry(
      [
        [inner, -0.006],
        [outer, -0.006],
        [outer, 0.006],
        [inner, 0.006],
        [inner, -0.006],
      ].map(([r, y]) => new T.Vector2(r, y)),
      24,
    );
  }
  function socketHead(radius: number, depth: number) {
    const shape = new T.Shape(),
      hole = new T.Path();
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3,
        x = Math.cos(angle),
        y = Math.sin(angle);
      if (i === 0) {
        shape.moveTo(radius * x, radius * y);
        hole.moveTo(radius * 0.42 * x, -radius * 0.42 * y);
      } else {
        shape.lineTo(radius * x, radius * y);
        hole.lineTo(radius * 0.42 * x, -radius * 0.42 * y);
      }
    }
    shape.closePath();
    hole.closePath();
    shape.holes.push(hole);
    const cylinder = new T.CylinderGeometry(radius, radius, depth / 2, 6)
      .rotateY(Math.PI / 2)
      .translate(0, -depth / 4, 0);
    const base = cylinder.toNonIndexed();
    cylinder.dispose();
    const socket = new T.ExtrudeGeometry(shape, { depth: depth / 2, bevelEnabled: false }).rotateX(
      -Math.PI / 2,
    );
    const geometry = mergeGeometries([base, socket]);
    base.dispose();
    socket.dispose();
    return geometry;
  }
  const shell = part('shield', wall(1.45, 1.36, 3.9, true), finishes.housing, [0, 0, -1.95]);
  shell.name = 'shield-cutaway-wall';
  part('shield', new RoundedBoxGeometry(3.4, 0.22, 4.5, 3, 0.06), finishes.dark, [0, -1.65, 0]);
  for (let x = -2; x <= 2; x++)
    for (let y = -2; y <= 2; y++)
      if (x * x + y * y < 6) {
        const fuel = part('core', new T.CylinderGeometry(0.22, 0.22, 2.6, 6), finishes.graphite, [
          x * 0.43,
          y * 0.43,
          0,
        ]);
        fuel.rotation.x = Math.PI / 2;
        const pipe = part('pipes', new T.CylinderGeometry(0.035, 0.035, 4.3, 24), finishes.gold, [
          x * 0.43 + 0.12,
          y * 0.43,
          0.7,
        ]);
        pipe.rotation.x = Math.PI / 2;
      }
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const drum = part('drums', new T.CylinderGeometry(0.16, 0.16, 2.8, 48), finishes.copper, [
      1.15 * Math.cos(angle),
      1.15 * Math.sin(angle),
      0,
    ]);
    drum.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 10; i++)
    part('exchanger', new RoundedBoxGeometry(2.5, 2.5, 0.035, 2, 0.012), finishes.metal, [
      0,
      0,
      2.35 + i * 0.09,
    ]);
  for (const [x, z] of [
    [3, 1.7],
    [3, 3.2],
  ]) {
    const machine = part('cycle', new T.CylinderGeometry(0.5, 0.5, 0.9, 64), finishes.housing, [
      x,
      0,
      z,
    ]);
    machine.rotation.z = Math.PI / 2;
  }
  for (const mesh of groups.get('cycle')!.children)
    mesh.userData.cyclePart = mesh.position.z === 1.7 ? 'compressor' : 'turbine';
  for (const mesh of groups.get('exchanger')!.children) mesh.userData.cyclePart = 'heater';
  const coolerFins = Array.from({ length: 9 }, (_, i) =>
    new RoundedBoxGeometry(0.9, 0.8, 0.045, 2, 0.015).translate(3, -1.05, 1.9 + i * 0.12),
  );
  const cooler = detail('cycle', coolerFins, finishes.housing, 'cooler-fins');
  cooler.userData.cyclePart = 'cooler';
  for (const z of [1.7, 3.2])
    part('cycle', new T.BoxGeometry(1.7, 0.12, 0.12), finishes.copper, [1.95, 0, z]);
  part('power', new RoundedBoxGeometry(1.2, 1.7, 1.1, 3, 0.06), finishes.dark, [3, -0.1, -1]);
  // These joints and machine surfaces are illustrative, not construction specifications.
  const shieldWashers: T.BufferGeometry[] = [],
    cycleWashers: T.BufferGeometry[] = [];
  for (const z of [-1.95, 1.95]) {
    part('shield', wall(1.52, 1.34, 0.08), finishes.metal, [0, 0, z - 0.04]);
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      shieldWashers.push(
        washer(0.064, 0.045)
          .rotateX(Math.PI / 2)
          .translate(1.46 * Math.cos(angle), 1.46 * Math.sin(angle), z + Math.sign(z) * 0.046),
      );
      const bolt = part('shield', socketHead(0.045, 0.065), finishes.metal, [
        1.46 * Math.cos(angle),
        1.46 * Math.sin(angle),
        z + Math.sign(z) * 0.06,
      ]);
      bolt.rotation.x = (Math.sign(z) * Math.PI) / 2;
      bolt.name = 'shield-socket-head';
    }
  }
  for (const z of [2.3, 3.21]) {
    part('exchanger', new T.BoxGeometry(2.65, 0.1, 0.11), finishes.dark, [0, 1.25, z]);
    part('exchanger', new T.BoxGeometry(2.65, 0.1, 0.11), finishes.dark, [0, -1.25, z]);
  }
  for (const x of [-1.13, 1.13])
    for (const y of [-1.13, 1.13]) {
      const tie = part(
        'exchanger',
        new T.CylinderGeometry(0.045, 0.045, 1.12, 12),
        finishes.copper,
        [x, y, 2.78],
      );
      tie.rotation.x = Math.PI / 2;
    }
  for (const z of [1.7, 3.2]) {
    for (const x of [2.55, 3.45]) {
      const flange = part('cycle', new T.CylinderGeometry(0.56, 0.56, 0.09, 48), finishes.metal, [
        x,
        0,
        z,
      ]);
      flange.rotation.z = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        cycleWashers.push(
          washer(0.054, 0.035)
            .rotateZ(Math.PI / 2)
            .translate(
              x + Math.sign(x - 3) * 0.051,
              0.46 * Math.cos(angle),
              z + 0.46 * Math.sin(angle),
            ),
        );
        const bolt = part('cycle', socketHead(0.035, 0.12), finishes.dark, [
          x,
          0.46 * Math.cos(angle),
          z + 0.46 * Math.sin(angle),
        ]);
        bolt.rotation.z = (-Math.sign(x - 3) * Math.PI) / 2;
        bolt.name = 'cycle-socket-head';
      }
    }
  }
  // Repeated ribs and end bells make the two machine housings distinct from the fuel.
  const ribs: T.BufferGeometry[] = [],
    endBells: T.BufferGeometry[] = [],
    joints: T.BufferGeometry[] = [];
  for (const z of [1.7, 3.2]) {
    for (let i = 0; i < 7; i++)
      ribs.push(
        new T.TorusGeometry(0.503, 0.013, 6, 48)
          .rotateY(Math.PI / 2)
          .translate(2.64 + i * 0.12, 0, z),
      );
    joints.push(
      new T.CylinderGeometry(0.519, 0.519, 0.045, 48).rotateZ(Math.PI / 2).translate(3, 0, z),
    );
    for (const direction of [-1, 1]) {
      const profile = [
        [0, -0.035],
        [0.23, -0.035],
        [0.33, -0.02],
        [0.38, 0.015],
        [0.38, 0.04],
        [0.34, 0.055],
        [0.11, 0.055],
        [0.11, 0.1],
        [0, 0.1],
      ];
      endBells.push(
        new T.LatheGeometry(
          profile.map(([r, y]) => new T.Vector2(r, y)),
          48,
        )
          .rotateZ((-direction * Math.PI) / 2)
          .translate(3 + direction * 0.45, 0, z),
      );
    }
  }
  detail('cycle', ribs, finishes.metal, 'cycle-housing-ribs');
  detail('cycle', endBells, finishes.housing, 'cycle-end-bells');
  detail('cycle', joints, finishes.dark, 'cycle-housing-joints');
  // A visible return connection relates the two schematic cycle machines.
  const returnPipe = part(
    'cycle',
    new T.CylinderGeometry(0.09, 0.09, 1.5, 20),
    finishes.copper,
    [3, 0, 2.45],
  );
  returnPipe.rotation.x = Math.PI / 2;
  for (let i = 0; i < 7; i++)
    part('power', new T.BoxGeometry(1.22, 0.035, 0.035), finishes.metal, [
      3,
      -0.6 + i * 0.18,
      -1.57,
    ]);
  detail('shield', shieldWashers, finishes.metal, 'shield-fastener-washers');
  detail('cycle', cycleWashers, finishes.metal, 'cycle-fastener-washers');
  const particle = new T.Group();
  root.add(particle);
  particle.visible = false;
  const layerMeshes: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[][] = [];
  const colors = [0xbd8655, 0x57595a, 0x303b3d, 0xc5b781, 0x354347];
  // Non-overlapping spherical shells expose a common open sector.
  for (let i = 0; i < 5; i++) {
    const outer = 0.6 + i * 0.23,
      inner = i === 0 ? 0 : 0.6 + (i - 1) * 0.23;
    const shape = new T.SphereGeometry(outer, 48, 32, Math.PI, Math.PI * 1.5);
    const mesh = new T.Mesh(
      shape,
      new T.MeshStandardMaterial({ color: colors[i], side: T.DoubleSide, roughness: 0.7 }),
    );
    layerIds.set(mesh, TRISO_LAYERS[i].id);
    particle.add(mesh);
    layerMeshes.push([mesh]);
    if (inner > 0) {
      for (const phi of [Math.PI, Math.PI * 2.5]) {
        const points: number[] = [];
        const point = (r: number, theta: number) => [
          -r * Math.cos(phi) * Math.sin(theta),
          r * Math.cos(theta),
          r * Math.sin(phi) * Math.sin(theta),
        ];
        for (let j = 0; j < 32; j++) {
          const a = (j * Math.PI) / 32,
            b = ((j + 1) * Math.PI) / 32;
          const vertices = [
            point(inner, a),
            point(outer, a),
            point(outer, b),
            point(inner, a),
            point(outer, b),
            point(inner, b),
          ];
          for (const vertex of vertices) points.push(...vertex);
        }
        const faceGeometry = new T.BufferGeometry();
        faceGeometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
        faceGeometry.computeVertexNormals();
        const face = new T.Mesh(faceGeometry, mesh.material);
        layerIds.set(face, TRISO_LAYERS[i].id);
        particle.add(face);
        layerMeshes[i].push(face);
      }
    }
  }
  function highlightCycle(selected?: CyclePart) {
    for (const mesh of picks) {
      const part = CYCLE_PARTS.find((item) => item.id === mesh.userData.cyclePart);
      if (!part) continue;
      mesh.material.emissive.set(part && (!selected || selected === part.id) ? part.color : 0);
      mesh.material.emissiveIntensity = selected ? 0.45 : 0.2;
    }
  }
  function select(id: AntaresComponentId) {
    for (const mesh of picks) {
      mesh.material.emissive.setHex(componentIds.get(mesh) === id ? 0x614321 : 0);
      mesh.material.emissiveIntensity = 0.09;
    }
    if (id === 'cycle') highlightCycle();
  }
  function view(mode: AntaresView, exploded: boolean, cutaway: boolean) {
    for (const [id, group] of groups) {
      group.visible = mode === 'assembly';
      group.position.x = exploded
        ? (['shield', 'drums', 'core', 'pipes', 'exchanger', 'cycle', 'power'].indexOf(id) - 2) *
          0.55
        : 0;
    }
    shell.visible = cutaway;
    particle.visible = mode === 'particle';
    // Closed inspection uses a second shell, rather than filling the cutaway with a false window.
    cover.visible = mode === 'assembly' && !cutaway;
    if (mode !== 'assembly') flow.visible = false;
  }
  const cover = part('shield', wall(1.45, 1.36, 3.9), finishes.housing, [0, 0, -1.95]);
  cover.name = 'shield-closed-wall';
  cover.visible = false;
  const flow = new T.Group();
  root.add(flow);
  flow.visible = false;
  const dot = new T.Mesh(
    new T.SphereGeometry(0.075, 12, 8),
    new T.MeshBasicMaterial({ color: 0xe4b679 }),
  );
  flow.add(dot);
  const route = new T.Line(
    new T.BufferGeometry(),
    new T.LineDashedMaterial({ color: 0xe4b679, dashSize: 0.12, gapSize: 0.09 }),
  );
  flow.add(route);
  const flowAnchors: [AntaresComponentId, T.Vector3][] = [
    ['core', new T.Vector3(0, 0, -1)],
    ['pipes', new T.Vector3(0.7, 0.4, 0.9)],
    ['exchanger', new T.Vector3(0, 0, 2.7)],
    ['cycle', new T.Vector3(3, 0, 2.5)],
    ['power', new T.Vector3(3, 0, -1)],
  ];
  function showFlow(progress: number, enabled: boolean) {
    flow.visible = enabled;
    if (!enabled) return;
    const frame = flowFrame(progress),
      positions = flowAnchors.map(([id, p]) => p.clone().add(groups.get(id)!.position));
    route.geometry.setFromPoints(positions);
    route.computeLineDistances();
    const start = positions[Math.max(0, frame.index - 1)],
      end = positions[frame.index];
    dot.position.copy(start).lerp(end, frame.local);
    select(frame.id);
  }
  function selectLayer(id: TrisoLayerId) {
    for (let i = 0; i < TRISO_LAYERS.length; i++)
      for (const mesh of layerMeshes[i]) {
        mesh.material.emissive.setHex(TRISO_LAYERS[i].id === id ? 0x7a5c2d : 0);
        mesh.material.emissiveIntensity = 0.12;
      }
  }
  // Attach each leader to a component surface, instead of an empty group center.
  const labelAnchors: Record<AntaresComponentId, T.Vector3> = {
    shield: new T.Vector3(-0.29, 1.46, -2.002),
    drums: new T.Vector3(1.15, 0.12, -1.4),
    core: new T.Vector3(0.43, 0.43, -1.3),
    pipes: new T.Vector3(0.98, 0.43, -1.45),
    exchanger: new T.Vector3(1.25, 1.15, 2.35),
    cycle: new T.Vector3(3.505, 0.2, 1.7),
    power: new T.Vector3(3.6, 0.3, -1.2),
  };
  return {
    root,
    groups,
    picks,
    particle,
    layerMeshes,
    componentIds,
    layerIds,
    labelAnchors,
    select,
    highlightCycle,
    selectLayer,
    showFlow,
    view,
  };
}
/** A blocked anchor is internal to the visible surface along this viewing ray. */
export function projectAntaresAnchor(
  model: ReturnType<typeof buildAntaresAssembly>,
  camera: T.PerspectiveCamera,
  id: AntaresComponentId,
) {
  model.root.updateMatrixWorld(true);
  const anchor = model.groups.get(id)!.localToWorld(model.labelAnchors[id].clone());
  const point = anchor.clone().project(camera),
    origin = new T.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const direction = anchor.clone().sub(origin),
    distance = direction.length();
  const ray = new T.Raycaster(origin, direction.normalize(), 0, Math.max(0, distance - 0.04));
  const blocked = ray
    .intersectObjects(model.picks, false)
    .some((hit) => hit.object.visible && hit.object.parent?.visible);
  return {
    x: (point.x + 1) / 2,
    y: (1 - point.y) / 2,
    visible: model.groups.get(id)!.visible && point.z >= -1 && point.z <= 1,
    internal: blocked,
  };
}
export function createAntaresScene(
  canvas: HTMLCanvasElement,
  onSelect: (id: AntaresComponentId) => void,
  onLayer: (id: TrisoLayerId) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.setClearColor(0x08090b);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 100),
    model = buildAntaresAssembly();
  scene.add(model.root);
  camera.position.set(7, 5, -8);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0.6, 0, 0.6);
  controls.enableDamping = true;
  // Narrow studio strips give bright rims while the open cavities stay dark.
  const studioEnvironment = () => metalStudioEnvironment(renderer);
  let environment = studioEnvironment();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.85;
  scene.add(new T.HemisphereLight(0xe9f1ff, 0x17120e, 0.12));
  const rim = new T.DirectionalLight(0xf4f6ff, 2.5);
  rim.position.set(-3, 5, -4);
  rim.castShadow = true;
  rim.shadow.mapSize.set(1024, 1024);
  rim.shadow.camera.left = -9;
  rim.shadow.camera.right = 9;
  rim.shadow.camera.top = 9;
  rim.shadow.camera.bottom = -9;
  rim.shadow.camera.near = 0.5;
  rim.shadow.camera.far = 25;
  rim.shadow.normalBias = 0.025;
  rim.shadow.bias = -0.0001;
  scene.add(rim);
  const warm = new T.DirectionalLight(0xe4c9a0, 0.3);
  warm.position.set(4, -1, 3);
  scene.add(warm);
  const key = new T.DirectionalLight(0xffffff, 0.65);
  key.position.set(2, 6, 4);
  scene.add(key);
  let dirty = true;
  // Release old GL handles before Three installs its restored resource caches.
  canvas.addEventListener('webglcontextlost', () => {
    environment.dispose();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.setClearColor(0x08090b);
    const previous = environment;
    environment = studioEnvironment();
    scene.environment = environment.texture;
    const size = renderer.getSize(new T.Vector2());
    renderer.setViewport(0, 0, size.x, size.y);
    previous.dispose();
    dirty = true;
  });
  controls.addEventListener('change', () => {
    dirty = true;
  });
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  let down: [number, number] = [0, 0];
  canvas.addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY];
  });
  canvas.addEventListener('pointerup', (e) => {
    if (currentView === 'atoms') return;
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pointer, camera);
    if (model.particle.visible) {
      const hit = ray.intersectObjects(model.layerMeshes.flat())[0];
      const layer = hit ? model.layerIds.get(hit.object) : undefined;
      if (layer) onLayer(layer);
      return;
    }
    const hit = ray
      .intersectObjects(model.picks)
      .find((h) => h.object.parent?.visible && h.object.visible);
    const id = hit ? model.componentIds.get(hit.object) : undefined;
    if (id) onSelect(id);
  });
  canvas.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-'].includes(e.key)) {
      e.preventDefault();
      moved = true;
      const d = camera.position.clone().sub(controls.target);
      if (e.key === '+' || e.key === '-') d.multiplyScalar(e.key === '+' ? 0.9 : 1.1);
      else
        d.applyAxisAngle(
          new T.Vector3(
            e.key === 'ArrowUp' || e.key === 'ArrowDown' ? 1 : 0,
            e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? 1 : 0,
            0,
          ),
          e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 0.1 : -0.1,
        );
      camera.position.copy(controls.target).add(d);
    }
  });
  // Fit each new frame shape until the viewer moves the camera.
  let moved = false;
  controls.addEventListener('start', () => {
    moved = true;
  });
  const resize = new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    dirty = true;
    if (!moved) home();
  });
  resize.observe(canvas);
  let onFrame: ((time: number) => void) | undefined;
  // Playback and damping still advance each frame. Only changed scenes need GPU work.
  renderer.setAnimationLoop((time) => {
    onFrame?.(time);
    controls.update();
    if (dirty) {
      dirty = false;
      renderer.render(scene, camera);
    }
  });
  let currentView: AntaresView = 'assembly',
    lastExploded = false,
    lastCutaway = true;
  const projected = new Map<AntaresComponentId, ReturnType<typeof projectAntaresAnchor>>();
  let projectionState = '';
  let atoms: ReturnType<typeof buildSicSnapshots> | undefined;
  function home() {
    dirty = true;
    moved = false;
    // An update without damping removes the motion that remains from a drag.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    const bounds = new T.Box3();
    if (currentView === 'atoms' && atoms) bounds.setFromObject(atoms.root);
    else if (currentView === 'particle') bounds.setFromObject(model.particle);
    else for (const group of model.groups.values()) bounds.union(new T.Box3().setFromObject(group));
    const parts =
      currentView === 'assembly'
        ? model.picks.map((mesh) => new T.Box3().setFromObject(mesh))
        : undefined;
    const fit = fitAntaresCamera(bounds, camera.aspect, currentView, parts);
    camera.position.copy(fit.position);
    controls.target.copy(fit.target);
    controls.update();
  }

  return {
    ...model,
    home,
    highlightCycle(part?: CyclePart) {
      model.highlightCycle(part);
      dirty = true;
    },
    select(id: AntaresComponentId) {
      model.select(id);
      dirty = true;
    },
    selectLayer(id: TrisoLayerId) {
      model.selectLayer(id);
      dirty = true;
    },
    showFlow(progress: number, enabled: boolean) {
      model.showFlow(progress, enabled);
      dirty = true;
    },
    setAtomicData(data: SicSnapshots) {
      dirty = true;
      const replacement = buildSicSnapshots(data);
      if (atoms) {
        scene.remove(atoms.root);
        atoms.dispose();
      }
      atoms = replacement;
      atoms.root.visible = currentView === 'atoms';
      scene.add(atoms.root);
      if (currentView === 'atoms') home();
    },
    atomicFrame(index: number) {
      atoms?.frame(index);
      dirty = true;
    },
    onFrame(callback: (time: number) => void) {
      onFrame = callback;
    },
    project(id: AntaresComponentId) {
      const state = [
        ...camera.matrixWorld.elements,
        ...camera.projectionMatrix.elements,
        currentView,
        lastExploded,
        lastCutaway,
      ].join(',');
      if (state !== projectionState) {
        projected.clear();
        projectionState = state;
      }
      let point = projected.get(id);
      if (!point) {
        point = projectAntaresAnchor(model, camera, id);
        projected.set(id, point);
      }
      return point;
    },
    view(mode: AntaresView, exploded: boolean, cutaway: boolean) {
      dirty = true;
      const reframe = mode !== currentView || exploded !== lastExploded;
      model.view(mode, exploded, cutaway);
      currentView = mode;
      lastExploded = exploded;
      lastCutaway = cutaway;
      if (reframe) home();
      if (atoms) atoms.root.visible = mode === 'atoms';
    },
  };
}

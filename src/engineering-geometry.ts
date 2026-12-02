import * as THREE from 'three';

export type EngineeringMode =
  | 'centrifuge'
  | 'rotating'
  | 'doublewell'
  | 'doublewell-dynamics'
  | 'gyro'
  | 'icr'
  | 'curved'
  | 'beam-target'
  | 'blanket';
export type EngineeringGeometryOptions = {
  mode?: string;
  kind?: string;
  radiusM?: number;
  lengthM?: number;
  sourceRadiusM?: number;
  beamAreaM2?: number;
  filmThicknessM?: number;
  backingThicknessM?: number;
  boundary?: string;
  curvatureRadiusM?: number;
  depthSegments?: number;
};
export type EngineeringDomain = {
  coordinateSystem: string;
  mode: EngineeringMode;
  radiusM: number;
  lengthM: number;
  constructionBasis: string;
  kind?: string;
  beamAreaM2?: number;
  filmThicknessM?: number;
  backingThicknessM?: number;
  targetFrontZ?: number;
  beamDirection?: number[];
  layerScale?: number;
  constructionLengthM?: number;
  constructionLengthBasis?: string;
  curvatureRadiusM?: number;
  bendAngleRad?: number;
  absorbingBoundaries?: boolean;
  boundary?: string;
  sourceRadiusM?: number | null;
  sourceGeometryBasis?: string;
};
export type EngineeringGeometry = {
  group: THREE.Group;
  surfaces: Map<string, THREE.Mesh>;
  domain: EngineeringDomain;
  dispose(): void;
};
type Point = readonly [number, number, number];

/** SI local coordinates: x/y transverse, z axial. No implicit display rescaling. */
export const solverToScene = (
  [x, y, z]: readonly number[],
  lengthM: number,
): [number, number, number] => [z - lengthM / 2, y, -x];
export const sceneToSolver = (
  [x, y, z]: readonly number[],
  lengthM: number,
): [number, number, number] => [-z, y, x + lengthM / 2];
const ASSUMED = 'Illustrative construction; not an as-built drawing or a solved material property.';
const SOLVED = 'Accepted numerical domain, metres; construction does not change solver boundaries.';
const MODES: readonly EngineeringMode[] = [
  'centrifuge',
  'rotating',
  'doublewell',
  'doublewell-dynamics',
  'gyro',
  'icr',
  'curved',
  'beam-target',
  'blanket',
];
function isEngineeringMode(mode: string | undefined): mode is EngineeringMode {
  return MODES.some((candidate) => candidate === mode);
}
const TAU = 2 * Math.PI;
const positive = (value: number | undefined, name: string): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
    throw new RangeError(`${name} must be finite and positive.`);
  return value;
};

/** Closed annular sector, including radial cut faces. Axial direction is local z. */
export function annulus(
  inner: number,
  outer: number,
  depth: number,
  start = 0,
  sweep = TAU,
  segments = 72,
) {
  // Separate axial, cylindrical and chamfer vertices: averaging across those
  // boundaries rounds the face normals and erases the machined edge highlight.
  const b = inner > 0 ? Math.min((outer - inner) * 0.18, depth * 0.12) : 0,
    h = depth / 2;
  const profile: [number, number][] = b
    ? [
        [inner, -h + b],
        [inner + b, -h],
        [outer - b, -h],
        [outer, -h + b],
        [outer, h - b],
        [outer - b, h],
        [inner + b, h],
        [inner, h - b],
      ]
    : [
        [inner, -h],
        [outer, -h],
        [outer, h],
        [inner, h],
      ];
  const positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (let j = 0; j < profile.length; j++) {
    const [r0, z0] = profile[j],
      [r1, z1] = profile[(j + 1) % profile.length],
      dr = r1 - r0,
      dz = z1 - z0,
      n = Math.hypot(dr, dz),
      base = positions.length / 3;
    if (r0 === 0 && r1 === 0) continue;
    for (let i = 0; i <= segments; i++) {
      const a = start + (sweep * i) / segments,
        c = Math.cos(a),
        s = Math.sin(a);
      for (const [r, z, v] of [
        [r0, z0, 0],
        [r1, z1, 1],
      ]) {
        positions.push(r * c, r * s, z);
        normals.push((dz * c) / n, (dz * s) / n, -dr / n);
        uvs.push(i / segments, v);
      }
    }
    for (let i = 0; i < segments; i++) {
      const a = base + 2 * i;
      if (r0 > 0) indices.push(a, a + 2, a + 3);
      if (r1 > 0) indices.push(a, a + 3, a + 1);
    }
  }
  if (sweep < TAU) {
    const triangles = THREE.ShapeUtils.triangulateShape(
      profile.map(([r, z]) => new THREE.Vector2(r, z)),
      [],
    );
    for (const [a, sign] of [
      [start, -1],
      [start + sweep, 1],
    ]) {
      const base = positions.length / 3,
        c = Math.cos(a),
        s = Math.sin(a);
      for (const [r, z] of profile) {
        positions.push(r * c, r * s, z);
        normals.push(-sign * s, sign * c, 0);
        uvs.push((r - inner) / (outer - inner), (z + h) / depth);
      }
      for (const t of triangles)
        indices.push(...(sign < 0 ? t : [...t].reverse()).map((i) => base + i));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** Optical finish only; no inferred alloy, wear or temperature field. */
export function machinedMetal(
  color: THREE.ColorRepresentation,
  roughness = 0.36,
  anisotropy = 0.35,
) {
  const data = new Uint8Array(128 * 32 * 4);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4,
        v = 215 + (((y * 73 + Math.imul(x + 1, 1103515245)) >>> 8) % 41);
      data.set([v, v, v, 255], i);
    }
  const texture = new THREE.DataTexture(data, 128, 32);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 2);
  texture.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 1,
    roughness,
    roughnessMap: texture,
    anisotropy,
  });
}

export function buildEngineeringGeometry(options: EngineeringGeometryOptions): EngineeringGeometry {
  const mode = options.mode ?? options.kind;
  if (!isEngineeringMode(mode)) throw new RangeError('Unsupported engineering geometry mode.');
  const beam = mode === 'beam-target',
    blanket = mode === 'blanket';
  const radius = positive(
    beam ? Math.sqrt(positive(options.beamAreaM2, 'beamAreaM2') / Math.PI) : options.radiusM,
    'radiusM',
  );
  const length = positive(options.lengthM ?? (beam ? 0.45 : blanket ? 2 : undefined), 'lengthM');
  if (beam) {
    positive(options.filmThicknessM, 'filmThicknessM');
    positive(options.backingThicknessM, 'backingThicknessM');
  }
  if (
    mode === 'doublewell-dynamics' &&
    (!options.boundary || !['open', 'closed'].includes(options.boundary))
  )
    throw new RangeError('Double-well dynamics requires its accepted open/closed boundary.');
  if (
    options.sourceRadiusM !== undefined &&
    positive(options.sourceRadiusM, 'sourceRadiusM') >= radius
  )
    throw new RangeError('Source support must lie inside the numerical radius.');
  const group = new THREE.Group();
  group.name = `engineering-${mode}`;
  group.userData = { coordinateSystem: 'SI solver xyz; axial z', mode, geometryBasis: ASSUMED };
  const surfaces = new Map<string, THREE.Mesh>(),
    hardware = new THREE.Group();
  hardware.name = 'construction';
  group.add(hardware);
  const materials = {
    steel: machinedMetal(0x8b969b, 0.34, 0.45),
    copper: machinedMetal(0xb66c3e, 0.33, 0.3),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xd5d1bf, metalness: 0.02, roughness: 0.32 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x182427, metalness: 0.25, roughness: 0.65 }),
    film: new THREE.MeshStandardMaterial({ color: 0x8dada6, metalness: 0.23, roughness: 0.42 }),
    fluid: new THREE.MeshStandardMaterial({ color: 0x548b9d, metalness: 0.16, roughness: 0.22 }),
    hidden: new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
  const materialLabels = {
    steel: 'Assumed stainless-steel finish; alloy unspecified',
    copper: 'Assumed copper winding / electrode',
    ceramic: 'Assumed alumina insulator',
    dark: 'Illustrative structural metal',
    film: 'LiT target composition from source architecture; optical finish illustrative',
    fluid: 'Illustrative coolant; fluid unspecified',
    hidden: 'Numerical surface, no construction material',
  };
  function mesh(
    name: string,
    geometry: THREE.BufferGeometry,
    material: keyof typeof materials,
    componentId: string,
    position: Point = [0, 0, 0],
    parent: THREE.Object3D = hardware,
  ) {
    const item = new THREE.Mesh(geometry, materials[material]);
    item.name = name;
    item.position.set(...position);
    item.userData = {
      componentId: componentId === 'support' && !beam ? 'supports' : componentId,
      geometryBasis: ASSUMED,
      materialBasis: materialLabels[material],
    };
    parent.add(item);
    return item;
  }
  function ring(
    name: string,
    z: number,
    inner: number,
    outer: number,
    depth: number,
    material: keyof typeof materials,
    id: string,
    cut = false,
  ) {
    return mesh(
      name,
      annulus(inner, outer, depth, cut ? Math.PI * 0.75 : 0, cut ? Math.PI * 1.5 : TAU),
      material,
      id,
      [0, 0, z],
    );
  }
  function cylinder(
    name: string,
    r: number,
    depth: number,
    material: keyof typeof materials,
    id: string,
    position: Point,
  ) {
    const geometry = new THREE.CylinderGeometry(r, r, depth, 48);
    geometry.rotateX(Math.PI / 2);
    return mesh(name, geometry, material, id, position);
  }
  function box(
    name: string,
    size: Point,
    material: keyof typeof materials,
    id: string,
    position: Point,
  ) {
    return mesh(name, new THREE.BoxGeometry(...size), material, id, position);
  }
  function pipe(
    name: string,
    points: readonly Point[],
    tube: number,
    material: keyof typeof materials,
    id: string,
  ) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return mesh(name, new THREE.TubeGeometry(path, 32, tube, 10, false), material, id);
  }
  function surface(
    id: string,
    geometry: THREE.BufferGeometry,
    componentId: string,
    position: Point = [0, 0, 0],
    basis = SOLVED,
  ) {
    const item = mesh(id, geometry, 'hidden', componentId, position, group);
    item.visible = false;
    item.userData = {
      ...item.userData,
      surfaceId: id,
      surfaceRole: id,
      geometryBasis: basis,
      quantitativeOnly: true,
    };
    surfaces.set(id, item);
    return item;
  }
  function diskGeometry(r: number, normalZ = 1) {
    const g = new THREE.CircleGeometry(r, 72);
    if (normalZ < 0) g.rotateY(Math.PI);
    return g;
  }
  function flange(z: number, r: number, wall: number) {
    ring('Vacuum flange', z, r, r + wall * 3, wall * 1.6, 'steel', beam ? 'beamline' : 'fittings');
    ring(
      'Flange seal land',
      z + wall * 0.86,
      r + wall * 0.16,
      r + wall * 0.7,
      wall * 0.16,
      'dark',
      beam ? 'beamline' : 'seals',
    );
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16,
        rr = r + wall * 1.9;
      const bolt = cylinder(
        'Captive flange bolt',
        wall * 0.22,
        wall * 2.4,
        'steel',
        beam ? 'beamline' : 'fittings',
        [rr * Math.cos(a), rr * Math.sin(a), z],
      );
      bolt.userData.fastener = true;
    }
  }
  function coil(z: number, r: number, wall: number) {
    ring('Solenoid former', z, r + wall * 2, r + wall * 3.2, wall * 5, 'ceramic', 'coils');
    for (let i = 0; i < 7; i++)
      ring(
        'Copper solenoid turn',
        z + (i - 3) * wall * 0.65,
        r + wall * 3.2,
        r + wall * 4.6,
        wall * 0.48,
        'copper',
        'coils',
      );
    pipe(
      'Coil terminal',
      [
        [r + wall * 4.1, 0, z],
        [r + wall * 5.1, 0, z],
        [r + wall * 5.1, -wall * 3, z],
      ],
      wall * 0.22,
      'copper',
      'coils',
    );
  }
  function feet(r: number, L: number, wall: number) {
    box('Support bed', [r * 3.3, wall * 2, L + wall * 12], 'dark', 'support', [
      0,
      -r - wall * 8,
      L / 2,
    ]);
    for (const z of [L * 0.18, L * 0.82])
      for (const x of [-r * 0.65, r * 0.65]) {
        box('Support leg', [wall * 3, wall * 6, wall * 5], 'steel', 'support', [
          x,
          -r - wall * 5,
          z,
        ]);
        box('Isolation pad', [wall * 5, wall, wall * 7], 'ceramic', 'support', [
          x,
          -r - wall * 7.5,
          z,
        ]);
      }
  }
  function port(z: number, r: number, wall: number) {
    const p = ring('Diagnostic port', 0, wall * 1.2, wall * 2.2, wall * 6, 'steel', 'fittings');
    p.rotation.x = Math.PI / 2;
    p.position.set(0, -r - wall * 2, z);
    const cap = cylinder('Diagnostic viewport', wall * 1.1, wall * 0.7, 'ceramic', 'fittings', [
      0,
      -r - wall * 5.1,
      z,
    ]);
    cap.rotation.x = Math.PI / 2;
  }
  const domain: EngineeringDomain = {
    coordinateSystem: 'SI solver xyz; axial z',
    mode,
    radiusM: radius,
    lengthM: length,
    constructionBasis: ASSUMED,
  };
  if (beam) {
    const film = options.filmThicknessM!,
      backing = options.backingThicknessM!,
      r = radius,
      w = Math.max(r * 0.12, 0.001);
    Object.assign(domain, {
      kind: 'planar-target',
      beamAreaM2: options.beamAreaM2,
      filmThicknessM: film,
      backingThicknessM: backing,
      targetFrontZ: 0,
      beamDirection: [0, 0, 1],
      layerScale: 1,
    });
    const vesselR = Math.max(r * 2.5, 0.025),
      constructionLength = Math.max(length, 6 * vesselR),
      tubeStart = -constructionLength * 0.85,
      tubeEnd = film + backing;
    Object.assign(domain, {
      constructionLengthM: constructionLength,
      constructionLengthBasis:
        'Illustrative beamline length expands with the prescribed beam area; no flight or optics solution.',
    });
    ring(
      'Evacuated beam tube',
      (tubeStart + tubeEnd) / 2,
      vesselR,
      vesselR + w,
      tubeEnd - tubeStart,
      'steel',
      'beamline',
      true,
    );
    flange(tubeStart, vesselR, w);
    flange(tubeEnd, vesselR, w);
    const sourceZ = tubeStart - vesselR * 0.9;
    ring(
      'RF discharge envelope',
      sourceZ,
      vesselR * 0.73,
      vesselR * 0.84,
      vesselR * 1.8,
      'ceramic',
      'rf-source',
      true,
    );
    for (let i = 0; i < 6; i++)
      ring(
        'RF induction winding',
        sourceZ + (i - 2.5) * vesselR * 0.22,
        vesselR * 0.87,
        vesselR * 1.02,
        vesselR * 0.13,
        'copper',
        'rf-source',
      );
    ring(
      'Source vacuum adaptor',
      tubeStart - w * 0.5,
      vesselR * 0.73,
      vesselR + w,
      w,
      'steel',
      'beamline',
    );
    for (let i = 0; i < 3; i++) {
      const z = tubeStart + vesselR * (0.4 + i * 0.65);
      // No focusing/interception is solved: the illustrative bore must clear the prescribed beam.
      ring(
        'Extraction electrode',
        z,
        Math.max(r * 1.1, vesselR * 0.21),
        vesselR * 0.68,
        w * 0.8,
        'copper',
        'accelerator',
      );
      ring(
        'High-voltage ceramic spacer',
        z + w,
        vesselR * 0.7,
        vesselR * 0.88,
        w * 1.2,
        'ceramic',
        'accelerator',
      );
    }
    // Remove only the display's +y half to expose the true-depth section at y=0.
    // The numerical illuminated area remains the complete circular disk.
    const target = mesh('LiT film', annulus(0, r, film, Math.PI, Math.PI), 'film', 'target', [
      0,
      0,
      film / 2,
    ]);
    target.userData.geometryBasis =
      'Accepted film thickness and full circular uniform-area convention; SI true scale, half removed for inspection.';
    const backingMesh = mesh(
      'Target backing',
      annulus(0, r * 1.2, backing, Math.PI, Math.PI),
      'steel',
      'substrate',
      [0, 0, film + backing / 2],
    );
    backingMesh.userData.geometryBasis =
      'Accepted backing thickness; lateral support extent illustrative, half removed for inspection.';
    target.userData.cutaway = true;
    backingMesh.userData.cutaway = true;
    const jacketDepth = Math.max(w * 3, backing),
      jacketZ = film + backing + jacketDepth / 2;
    ring('Cooling manifold', jacketZ, r * 0.2, r * 1.3, jacketDepth, 'dark', 'substrate', true);
    for (const sign of [-1, 1])
      pipe(
        'Coolant connection',
        [
          [sign * r * 0.8, 0, film + backing + jacketDepth],
          [sign * r * 1.8, 0, film + backing + jacketDepth],
          [sign * r * 1.8, -r * 2, film + backing + jacketDepth],
        ],
        w * 0.4,
        'steel',
        'substrate',
      );
    ring(
      'Target retaining ring',
      film + backing / 2,
      r * 1.21,
      r * 1.45,
      backing + w,
      'steel',
      'support',
      true,
    );
    ring(
      'Target vacuum end plate',
      film + backing + w / 2,
      r * 1.2,
      vesselR + w,
      w,
      'steel',
      'beamline',
    );
    box(
      'Beamline support bed',
      [vesselR * 2.8, w * 3, constructionLength * 1.2],
      'dark',
      'support',
      [0, -vesselR * 1.6, -constructionLength * 0.45],
    );
    for (const z of [-constructionLength * 0.75, -constructionLength * 0.2])
      box('Beamline saddle', [vesselR * 1.4, vesselR * 0.5, w * 4], 'steel', 'support', [
        0,
        -vesselR * 1.25,
        z,
      ]);
    surface('target-film', diskGeometry(r, -1), 'target');
    surface('beam-footprint', diskGeometry(r, -1), 'beam');
    surface('target-backing', diskGeometry(r), 'substrate', [0, 0, film + backing]);
    surface('target-interface', diskGeometry(r), 'substrate', [0, 0, film]);
    // Side faces retain exact physical depth and allow finite-volume temperature painting.
    for (const [id, start, depth, componentId] of [
      ['target-film-depth', 0, film, 'target'],
      ['target-backing-depth', film, backing, 'substrate'],
    ] as const) {
      const g = new THREE.PlaneGeometry(r * 2, depth, 1, Math.max(1, options.depthSegments ?? 16));
      g.rotateX(Math.PI / 2);
      surface(id, g, componentId, [0, 0, start + depth / 2]);
    }
  } else if (mode === 'curved') {
    const R = positive(options.curvatureRadiusM, 'curvatureRadiusM'),
      angle = length / R;
    if (radius >= R || angle > TAU)
      throw new RangeError(
        'Curved guide requires radius < curvatureRadius and arc length ≤ one circumference.',
      );
    Object.assign(domain, {
      kind: 'curved-reference',
      curvatureRadiusM: R,
      bendAngleRad: angle,
      absorbingBoundaries: false,
      constructionBasis:
        'Channel aperture is illustrative; reduced solver predicts arc-length deflection only.',
    });
    class Arc extends THREE.Curve<THREE.Vector3> {
      constructor() {
        super();
      }
      override getPoint(t: number, target = new THREE.Vector3()) {
        const a = t * angle;
        return target.set(R * (1 - Math.cos(a)), 0, R * Math.sin(a));
      }
    }
    const arc = new Arc(),
      tube = new THREE.TubeGeometry(arc, 96, radius, 24, false);
    // Guide cage is deliberately open; no fictitious wall/acceptance surface is registered.
    const cage = mesh('Curved guide cage', tube, 'steel', 'vessel');
    cage.material = materials.steel.clone();
    cage.material.wireframe = true;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        a = t * angle,
        p = arc.getPoint(t),
        c = ring(
          'Curved-guide winding',
          0,
          radius * 1.08,
          radius * 1.21,
          radius * 0.12,
          'copper',
          'coils',
        );
      c.rotation.y = a;
      c.position.copy(p);
    }
    const start = ring(
      'Inlet slit frame',
      0,
      radius * 0.6,
      radius * 1.08,
      radius * 0.1,
      'steel',
      'source',
    );
    start.position.copy(arc.getPoint(0));
    const end = ring(
      'Diagnostic exit plane',
      0,
      radius * 0.6,
      radius * 1.08,
      radius * 0.1,
      'steel',
      'collectors',
    );
    end.rotation.y = angle;
    end.position.copy(arc.getPoint(1));
  } else if (blanket) {
    Object.assign(domain, {
      kind: 'blanket-reference',
      absorbingBoundaries: false,
      constructionBasis:
        'Published layer ordering and thickness where specified; major radius and unlisted thickness illustrative.',
    });
    const layers: [string, number, keyof typeof materials, string][] = [
      ['Tungsten armor', 0.005, 'steel', 'armor'],
      ['Inner V–4Cr–4Ti', 0.01, 'dark', 'structure'],
      ['Hg/Li channel', 0.21, 'fluid', 'multiplier'],
      ['Outer V–4Cr–4Ti', 0.03, 'dark', 'structure'],
      ['FLiBe blanket', 0.35, 'film', 'breeder'],
      ['Eurofer97 tank', 0.03, 'steel', 'tank'],
    ];
    let inner = radius;
    for (const [name, thickness, mat, id] of layers) {
      const item = ring(name, length / 2, inner, inner + thickness, length, mat, id, true);
      item.userData.materialBasis = `${name}; alchemy paper representative materials, not compact beam-target hardware.`;
      item.userData.geometryBasis =
        name === 'FLiBe blanket'
          ? 'Illustrative thickness, not a sourced dimension.'
          : 'Alchemy paper §4.1 representative layer thickness; cylindrical cutaway is illustrative.';
      inner += thickness;
    }
  } else {
    const w = Math.min(radius * 0.055, length * 0.015),
      hasBoundary = ['rotating', 'icr', 'doublewell-dynamics'].includes(mode);
    const absorbing =
      hasBoundary && (mode !== 'doublewell-dynamics' || options.boundary === 'open');
    Object.assign(domain, {
      kind: mode === 'gyro' ? 'gyro-reference' : 'cylinder',
      absorbingBoundaries: absorbing,
      boundary: hasBoundary
        ? absorbing
          ? 'absorbing'
          : 'specular radial; periodic axial'
        : 'not solved',
    });
    ring('Vessel pressure wall', length / 2, radius, radius + w, length, 'steel', 'vessel', true);
    flange(0, radius, w);
    flange(length, radius, w);
    for (const z of [0.18, 0.4, 0.6, 0.82].map((t) => t * length)) coil(z, radius, w);
    feet(radius, length, w);
    port(length * 0.68, radius, w);
    const opening = options.sourceRadiusM ?? radius * 0.12,
      sourceOuter = Math.max(radius * 0.32, opening + w * 2);
    Object.assign(domain, {
      sourceRadiusM: options.sourceRadiusM ?? null,
      sourceGeometryBasis:
        options.sourceRadiusM === undefined
          ? ASSUMED
          : 'Accepted initial source support; body construction illustrative.',
    });
    const body = ring(
      'Source body',
      -radius * 0.38,
      opening,
      sourceOuter,
      radius * 0.62,
      'steel',
      'source',
      true,
    );
    body.userData.sourceOpeningRadiusM = opening;
    ring('Source ceramic break', -w * 2, opening, sourceOuter, w * 2, 'ceramic', 'insulators');
    if (mode === 'icr') {
      for (const sign of [-1, 1]) {
        box(
          'RF resonant drive electrode',
          [w * 1.2, radius * 0.8, length * 0.48],
          'copper',
          'electrodes',
          [sign * radius * 0.82, 0, length * 0.5],
        );
        pipe(
          'RF electrode feed',
          [
            [sign * radius * 0.82, 0, length * 0.5],
            [sign * radius * 1.25, 0, length * 0.5],
            [sign * radius * 1.25, -radius * 0.5, length * 0.5],
          ],
          w * 0.45,
          'copper',
          'electrodes',
        );
      }
      ring(
        'Illustrative downstream collector',
        length + w * 3,
        radius * 0.12,
        radius * 0.84,
        w,
        'dark',
        'collectors',
      );
    } else if (['rotating', 'doublewell', 'doublewell-dynamics'].includes(mode)) {
      for (const end of [0, length])
        for (let i = 0; i < 5; i++) {
          const spacing = (radius - opening) / 5,
            ri = opening + i * spacing;
          ring(
            'Concentric bias electrode',
            end + (end === 0 ? -1 : 1) * w,
            ri,
            ri + spacing * 0.68,
            w * 0.7,
            'copper',
            'electrodes',
          );
          ring(
            'Bias electrode insulator',
            end + (end === 0 ? -1 : 1) * w * 1.6,
            ri,
            ri + spacing * 0.62,
            w * 0.4,
            'ceramic',
            'insulators',
          );
        }
    } else if (mode === 'centrifuge') {
      cylinder('Arc cathode', radius * 0.045, radius * 0.28, 'dark', 'source', [
        0,
        0,
        -radius * 0.14,
      ]);
      ring('Source discharge anode', 0, radius * 0.09, radius * 0.18, w, 'copper', 'source');
    }
    if (hasBoundary) {
      const wall = new THREE.CylinderGeometry(radius, radius, length, 96, 24, true);
      wall.rotateX(Math.PI / 2);
      surface('wall', wall, 'collectors', [0, 0, length / 2]);
      surface('source', diskGeometry(radius, -1), 'source');
      surface('end', diskGeometry(radius), 'collectors', [0, 0, length]);
    }
  }
  group.updateMatrixWorld(true);
  return {
    group,
    surfaces,
    domain,
    dispose() {
      const gs = new Set<THREE.BufferGeometry>(),
        ms = new Set<THREE.Material>();
      group.traverse((node) => {
        if ('geometry' in node && node.geometry instanceof THREE.BufferGeometry)
          gs.add(node.geometry as THREE.BufferGeometry);
        const material: unknown = 'material' in node ? node.material : undefined;
        const list: unknown[] = Array.isArray(material) ? material : [material];
        for (const m of list) if (m instanceof THREE.Material) ms.add(m as THREE.Material);
      });
      for (const g of gs) g.dispose();
      const textures = new Set<THREE.Texture>();
      for (const m of new Set([...ms, ...Object.values(materials)])) {
        for (const value of Object.values(m))
          if (value instanceof THREE.Texture) textures.add(value as THREE.Texture);
        m.dispose();
      }
      for (const texture of textures) texture.dispose();
      group.removeFromParent();
    },
  };
}

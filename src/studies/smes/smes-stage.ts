import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface SmesStageState {
  svgFamily: 'toroid' | 'solenoid' | 'shielded-pair' | 'modular' | 'iron-gap' | 'force-balanced' | 'ni-pancake';
  conductor: string;
  fieldT: number;
  energyNorm: number;
  storePowerNorm: number;
  cutaway: boolean;
  paused: boolean;
}
export interface SmesStageHandle {
  update(state: SmesStageState): void;
  resetCamera(): void;
  dispose(): void;
}
type Point = [number, number, number];
type FieldPath = (phase: number, lane: number) => Point;
const TAU = Math.PI * 2;
const HOME = new T.Vector3(4.6, 3.3, 5.2);
const TARGET = new T.Vector3(0, 0.1, 0);

/** Dispose shared resources once, including meshes hidden by the cutaway toggle. */
function release(group: T.Object3D, ownedMaterials: T.Material[] = []): void {
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>(ownedMaterials);
  group.traverse(object => {
    if (object instanceof T.Mesh || object instanceof T.Points) {
      const drawable = object as T.Mesh<T.BufferGeometry, T.Material | T.Material[]>;
      geometries.add(drawable.geometry);
      for (const material of Array.isArray(drawable.material) ? drawable.material : [drawable.material]) materials.add(material);
    }
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

function studio(renderer: T.WebGLRenderer): T.WebGLRenderTarget {
  const scene = new T.Scene();
  scene.background = new T.Color(0x08090b);
  const cards: [number, number, number, number, Point][] = [
    [0xf4f6ff, 8, 0.55, 8, [-4, 4, -3]],
    [0xffffff, 3.4, 0.8, 7, [4, 5, 2]],
    [0xe4c9a0, 0.9, 1.4, 5, [1, -3, -4]],
  ];
  for (const [color, strength, width, height, position] of cards) {
    const material = new T.MeshBasicMaterial({ color, side: T.DoubleSide });
    material.color.multiplyScalar(strength);
    const card = new T.Mesh(new T.PlaneGeometry(width, height), material);
    card.position.set(...position);
    card.lookAt(0, 0, 0);
    scene.add(card);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.06);
  release(scene);
  pmrem.dispose();
  return target;
}

function assembly(state: SmesStageState) {
  const group = new T.Group();
  const full = new T.Group(), open = new T.Group();
  group.add(full, open);
  const palette: Record<string, [number, number, number]> = {
    REBCO: [0xc97c3e, 0.88, 0.26], NbTi: [0x7e9bb5, 0.88, 0.24],
    'MgB₂': [0x8c7a6b, 0.84, 0.30], Copper: [0xd47a43, 0.90, 0.22],
  };
  const [color, metalness, roughness] = palette[state.conductor] ?? palette.REBCO;
  const winding = new T.MeshStandardMaterial({ color, metalness, roughness, emissive: 0x9c4114 });
  const steel = new T.MeshStandardMaterial({ color: 0xadb5bd, metalness: 0.9, roughness: 0.25 });
  const dark = new T.MeshStandardMaterial({ color: 0x6c757d, metalness: 0.9, roughness: 0.25 });
  const brass = new T.MeshStandardMaterial({ color: 0xb58b46, metalness: 0.88, roughness: 0.27 });
  const lead = new T.MeshStandardMaterial({ color: 0xd47a43, metalness: 0.9, roughness: 0.22, emissive: 0xff863a });
  const glass = new T.MeshPhysicalMaterial({ color: 0xb8c6d4, metalness: 0.15, roughness: 0.12,
    transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide });
  const caseSteel = new T.MeshStandardMaterial({ color: 0x8c8274, metalness: 0.95, roughness: 0.38, side: T.DoubleSide });
  const boreGlow = new T.MeshBasicMaterial({ color: 0xfff6ea });
  const flux = new T.MeshBasicMaterial({ color: 0x77dfff, transparent: true, opacity: 0.4, depthWrite: false, blending: T.AdditiveBlending });
  const shunt = new T.MeshBasicMaterial({ color: 0xffa449, transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending });
  function mesh(geometry: T.BufferGeometry, material: T.Material, position: Point, parent: T.Group = group) {
    const object = new T.Mesh(geometry, material);
    object.position.set(...position);
    parent.add(object);
    return object;
  }
  function cylinder(radius: number, height: number, position: Point, material: T.Material = steel, parent = group) {
    return mesh(new T.CylinderGeometry(radius, radius, height, 48), material, position, parent);
  }
  function ring(radius: number, tube: number, position: Point, material: T.Material = steel, parent = group, arc = TAU) {
    const object = mesh(new T.TorusGeometry(radius, tube, 10, 96, arc), material, position, parent);
    object.rotation.x = Math.PI / 2;
    return object;
  }
  function rod(a: Point, b: Point, radius = 0.045, material: T.Material = steel) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b);
    const object = cylinder(radius, start.distanceTo(end), [0, 0, 0], material);
    object.position.copy(start.add(end).multiplyScalar(0.5));
    object.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(new T.Vector3(...a)).normalize());
    return object;
  }
  function bolts(radius: number, y: number, count: number, x = 0) {
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count;
      const bolt = mesh(new T.CylinderGeometry(0.064, 0.064, 0.085, 6), dark, [x + radius * Math.cos(a), y, radius * Math.sin(a)]);
      bolt.rotation.y = a;
    }
  }
  function heads(x: number, radius: number, y: number, count = 4) {
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count + 0.6;
      const p: Point = [x + radius * Math.cos(a), y + 0.22, radius * Math.sin(a)];
      cylinder(0.105, 0.48, p, dark);
      cylinder(0.16, 0.065, [p[0], y + 0.49, p[2]]);
      cylinder(0.16, 0.065, [p[0], y, p[2]]);
    }
    cylinder(0.22, 0.35, [x, y + 0.2, -radius], dark);
    cylinder(0.29, 0.06, [x, y + 0.39, -radius]);
    for (const offset of [-0.09, 0.09]) {
      cylinder(0.035, 0.55, [x + offset, y + 0.65, -radius], lead);
      cylinder(0.065, 0.05, [x + offset, y + 0.93, -radius], brass);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3;
      const start: Point = [x + radius * Math.cos(a), 0, radius * Math.sin(a)];
      const end: Point = [x + (radius + 0.4) * Math.cos(a), 0, (radius + 0.4) * Math.sin(a)];
      rod(start, end, 0.09, dark);
      const port = ring(0.13, 0.035, end);
      port.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
  }
  function supports(x: number, radius: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count;
      rod([x + radius * Math.cos(a), -0.55, radius * Math.sin(a)],
        [x + (radius + 0.28) * Math.cos(a), -1.65, (radius + 0.28) * Math.sin(a)], 0.065, dark);
      cylinder(0.17, 0.065, [x + (radius + 0.28) * Math.cos(a), -1.68, (radius + 0.28) * Math.sin(a)], dark);
    }
  }
  function vessel(x: number, radius: number, height: number, toroidal = false) {
    for (const [parent, arc] of [[full, TAU], [open, 220 * Math.PI / 180]] as const) {
      if (toroidal) {
        ring(radius, 0.76, [x, 0, 0], glass, parent, arc);
        for (const y of [-0.65, 0.65]) ring(radius, 0.055, [x, y, 0], steel, parent, arc);
        if (parent === open) {
          for (const a of [0, arc]) {
            const rim = ring(0.76, 0.04, [x + radius * Math.cos(a), 0, -radius * Math.sin(a)], steel, parent);
            rim.rotation.set(0, a, 0);
          }
        }
      } else {
        mesh(new T.CylinderGeometry(radius, radius, height, 80, 1, true, 0, arc), glass, [x, 0, 0], parent);
        for (const y of [-height / 2, height / 2]) {
          ring(radius, 0.055, [x, y, 0], steel, parent, arc);
          const lid = mesh(new T.RingGeometry(0.3, radius, 80, 1, -Math.PI / 2, arc), glass, [x, y, 0], parent);
          // Match CylinderGeometry theta zero and its clockwise sweep from +Z.
          lid.rotation.x = -Math.PI / 2;
        }
      }
    }
  }
  function pancakes(x: number, radius: number, count: number, spacing: number, bore: number, ni = false) {
    for (let i = 0; i < count; i++) {
      const y = (i - (count - 1) / 2) * spacing;
      const disc = new T.Shape();
      disc.absarc(0, 0, radius, 0, TAU, false);
      const hole = new T.Path();
      hole.absarc(0, 0, bore, 0, TAU, true);
      disc.holes.push(hole);
      const coil = mesh(new T.ExtrudeGeometry(disc, { depth: spacing * 0.7, bevelEnabled: false, curveSegments: 64 }), winding, [x, y, 0]);
      coil.rotation.x = Math.PI / 2;
      for (let j = 0; j < 5; j++) ring(bore + (radius - bore) * (j + 0.5) / 5, 0.009, [x, y + 0.008, 0], ni ? brass : winding);
      if (ni) {
        ring(radius - 0.03, 0.025, [x, y + spacing * 0.2, 0], brass);
        ring(radius + 0.012, 0.013, [x, y, 0], shunt);
      }
    }
    const endY = count * spacing / 2 + 0.08;
    for (const y of [-endY, endY]) {
      ring((radius + bore) / 2, (radius - bore) / 2 + 0.08, [x, y, 0], dark).scale.z = 0.32;
      bolts(radius + 0.05, y + 0.07, 8, x);
    }
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      rod([x + (radius + 0.05) * Math.cos(a), -endY, (radius + 0.05) * Math.sin(a)],
        [x + (radius + 0.05) * Math.cos(a), endY, (radius + 0.05) * Math.sin(a)], ni ? 0.075 : 0.04);
    }
  }
  function tube(path: FieldPath, lane: number, material: T.Material = flux) {
    const points = Array.from({ length: 97 }, (_, i) => new T.Vector3(...path(i / 96, lane)));
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 96, 0.012, 5, false), material, [0, 0, 0]);
  }
  const paths: FieldPath[] = [];
  const torusPath: FieldPath = (phase, lane) => {
    const a = phase * TAU, b = lane * TAU;
    const r = 1.75 + 0.22 * Math.cos(b);
    return [r * Math.cos(a), 0.22 * Math.sin(b), r * Math.sin(a)];
  };
  const dipole = (x: number, outer: number, height: number): FieldPath => (phase, lane) => {
    const a = phase * TAU, az = lane * TAU;
    const r = 0.12 + outer * (1 - Math.cos(a)) / 2;
    return [x + r * Math.cos(az), height * Math.sin(a), r * Math.sin(az)];
  };
  switch (state.svgFamily) {
    case 'toroid':
    case 'force-balanced': {
      const balanced = state.svgFamily === 'force-balanced';
      for (let i = 0; i < 24; i++) {
        const a = i * TAU / 24;
        if (balanced) {
          const helix: FieldPath = (p) => {
            const t = p * TAU, az = a + 0.55 * Math.sin(t);
            const r = 1.75 + 0.58 * Math.cos(t);
            return [r * Math.cos(az), 0.58 * Math.sin(t), r * Math.sin(az)];
          };
          const curve = new T.CatmullRomCurve3(Array.from({ length: 97 }, (_, j) => new T.Vector3(...helix(j / 96, 0))));
          mesh(new T.TubeGeometry(curve, 96, 0.075, 8, true), winding, [0, 0, 0]);
        } else {
          // Banner look: each coil sits in a welded steel case, a flat annulus with a bolted rim.
          const shape = new T.Shape(); shape.absarc(0, 0, 0.74, 0, TAU, false);
          const bore = new T.Path(); bore.absarc(0, 0, 0.42, 0, TAU, true); shape.holes.push(bore);
          const caseGeometry = new T.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 72 });
          caseGeometry.translate(0, 0, -0.15);
          const coilCase = mesh(caseGeometry, caseSteel, [1.75 * Math.cos(a), 0, 1.75 * Math.sin(a)]);
          coilCase.rotation.set(0, -a, 0);
          for (let j = 0; j < 14; j++) {
            const b = j * TAU / 14;
            for (const side of [-0.16, 0.16]) {
              const r = 1.75 + 0.66 * Math.cos(b);
              const p: Point = [r * Math.cos(a) - side * Math.sin(a), 0.66 * Math.sin(b), r * Math.sin(a) + side * Math.cos(a)];
              const bolt = cylinder(0.022, 0.03, p, dark);
              bolt.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-Math.sin(a), 0, Math.cos(a)));
            }
          }
        }
      }
      if (!balanced) {
        mesh(new T.CylinderGeometry(0.95, 0.95, 1.2, 96, 1, true), caseSteel, [0, 0, 0]);
        ring(0.95, 0.024, [0, 0.6, 0], boreGlow);   // the bright bore lip that anchors the banner
      } else {
        for (const y of [-0.58, 0.58]) { ring(0.85, 0.055, [0, y, 0]); bolts(0.85, y, 24); }
        vessel(0, 1.75, 1.5, true); heads(0, 1.75, 0.68); supports(0, 1.9, 6);
      }
      paths.push(balanced ? (p, l) => {
        const a = p * TAU, b = a * 5 + l * TAU;
        return [(1.75 + 0.22 * Math.cos(b)) * Math.cos(a), 0.22 * Math.sin(b), (1.75 + 0.22 * Math.cos(b)) * Math.sin(a)];
      } : torusPath);
      break;
    }
    case 'solenoid':
      pancakes(0, 1.13, 8, 0.15, 0.55); vessel(0, 1.42, 1.65); heads(0, 1.1, 0.85); supports(0, 1.15, 4);
      paths.push(dipole(0, 2.25, 1.7));
      break;
    case 'shielded-pair':
      pancakes(0, 0.8, 8, 0.14, 0.4); pancakes(0, 1.52, 8, 0.16, 1.27);
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        rod([0.85 * Math.cos(a), 0, 0.85 * Math.sin(a)], [1.25 * Math.cos(a), 0, 1.25 * Math.sin(a)], 0.055);
      }
      vessel(0, 1.75, 1.75); vessel(0, 0.98, 2.05); heads(0, 1.35, 0.9); supports(0, 1.4, 4);
      paths.push(dipole(0, 1.02, 0.85));
      break;
    case 'modular':
      for (const x of [-1.65, 1.65]) {
        pancakes(x, 0.72, 8, 0.13, 0.32); vessel(x, 1, 1.5); heads(x, 0.65, 0.78, 1); supports(x, 0.8, 3);
        paths.push(dipole(x, 0.53, 0.64));
      }
      rod([-1.65, 0.45, 0], [1.65, 0.45, 0], 0.13, dark);
      for (const z of [-0.15, 0.15]) rod([-1.65, 0.8, z], [1.65, 0.8, z], 0.045, lead);
      break;
    case 'iron-gap': {
      for (let i = 0; i < 20; i++) {
        const z = (i - 9.5) * 0.075;
        for (const [size, p] of [ [[0.65, 2.9, 0.068], [-1.25, 0, z]], [[2.5, 0.55, 0.068], [0.25, 1.2, z]], [[2.5, 0.55, 0.068], [0.25, -1.2, z]] ] as [Point, Point][]) {
          mesh(new T.BoxGeometry(...size), dark, p);
        }
      }
      for (const y of [-0.62, 0.62]) {
        cylinder(0.57, 1.05, [0.6, y, 0], dark);
        for (let i = 0; i < 6; i++) ring(0.64, 0.095, [0.6, y + (i - 2.5) * 0.09, 0], winding);
        bolts(0.77, y > 0 ? 1.5 : -1.5, 8, 0.6);
      }
      const gap: FieldPath = (p, l) => {
        const a = l * TAU;
        return [0.6 + 0.33 * Math.cos(a), (p - 0.5) * 0.19, 0.33 * Math.sin(a)];
      };
      paths.push(gap); supports(0, 1.2, 4);
      break;
    }
    case 'ni-pancake':
      pancakes(0, 1.05, 14, 0.075, 0.32, true); heads(0, 0.85, 0.8, 1); supports(0, 0.85, 4);
      paths.push(dipole(0, 0.15, 0.8));
      break;
  }
  for (const path of paths) for (let i = 0; i < 8; i++) tube(path, i / 8);
  const positions = new Float32Array(320 * 3);
  const particleGeometry = new T.BufferGeometry();
  particleGeometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  const particleMaterial = new T.ShaderMaterial({
    uniforms: { brightness: { value: 1 }, pixelRatio: { value: 1 } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'uniform float pixelRatio; void main(){vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp(14.*pixelRatio/-p.z,1.,6.);}',
    fragmentShader: 'uniform float brightness; void main(){float r=length(gl_PointCoord-.5)*2.; if(r>1.)discard; gl_FragColor=vec4(.92,.96,1.,pow(1.-r,2.)*brightness);}',
  });
  group.add(new T.Points(particleGeometry, particleMaterial));
  function animate(time: number, current: SmesStageState, pixelRatio: number) {
    full.visible = !current.cutaway; open.visible = current.cutaway;
    const energy = T.MathUtils.clamp(current.energyNorm, 0, 1);
    const field = T.MathUtils.clamp(current.fieldT / 25, 0, 1);
    winding.emissiveIntensity = 0.015 + energy * field * 0.13;
    flux.opacity = 0.08 + energy * 0.36 + field * 0.12;
    shunt.opacity = energy * (0.16 + Math.abs(current.storePowerNorm) * 0.3);
    lead.emissive.setHex(current.storePowerNorm < 0 ? 0x409cff : 0xff863a);
    lead.emissiveIntensity = Math.abs(current.storePowerNorm) * (0.2 + 0.08 * Math.sin(time * 3));
    particleMaterial.uniforms.brightness.value = 0.25 + energy * 0.75;
    particleMaterial.uniforms.pixelRatio.value = pixelRatio;
    for (let i = 0; i < 320; i++) {
      const path = paths[i % paths.length];
      const p = path((i / 320 + time * 0.08) % 1, ((i * 0.61803398875) % 1));
      positions.set(p, i * 3);
    }
    particleGeometry.attributes.position.needsUpdate = true;
  }
  // Some families do not use every shared material; release those too on teardown.
  const materials = [winding, steel, dark, brass, lead, glass, flux, shunt, caseSteel, boreGlow];
  return { group, animate, dispose() { release(group, materials); } };
}

/** Mount a self-contained apparatus view; mounting does not modify the surrounding shell. */
export function mountSmesStage(host: HTMLElement): SmesStageHandle {
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  } catch {
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.textContent = 'The 3D magnet view needs WebGL.';
    host.append(message);
    return { update() {}, resetCamera() {}, dispose() { message.remove(); } };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%'; canvas.style.height = '100%';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Interactive superconducting magnet apparatus');
  host.append(canvas);
  const scene = new T.Scene();
  scene.background = new T.Color(0x030304);
  const environment = studio(renderer);
  scene.environment = environment.texture;
  const camera = new T.PerspectiveCamera(42, 1, 0.05, 60);
  camera.position.copy(HOME);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET); controls.enableDamping = true;
  controls.minDistance = 2.4; controls.maxDistance = 14;
  controls.maxPolarAngle = Math.PI * 0.88;
  controls.update();
  // Banner lighting: one hard warm light from above, a cool rim behind, a dim environment.
  const key = new T.DirectionalLight(0xffe2bd, 3.4); key.position.set(0.6, 6, 1.2); scene.add(key);
  const rim = new T.DirectionalLight(0xb6d5ff, 1.6); rim.position.set(-4, 2.5, -5); scene.add(rim);
  scene.environmentIntensity = 0.35;
  let state: SmesStageState = { svgFamily: 'toroid', conductor: 'REBCO', fieldT: 8, energyNorm: 0.5, storePowerNorm: 0, cutaway: true, paused: false };
  let apparatus = assembly(state); scene.add(apparatus.group);
  let disposed = false, resetting = false, elapsed = 0, previous = performance.now(), frame = 0;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cancelReset = () => { resetting = false; };
  controls.addEventListener('start', cancelReset);
  function homePosition() {
    const scale = camera.aspect < 0.85 ? 1.42 : camera.aspect < 1.1 ? 1.18 : 1;
    return HOME.clone().multiplyScalar(scale);
  }
  function resize() {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    if (!resetting && elapsed === 0) { camera.position.copy(homePosition()); controls.update(); }
  }
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  function render(now: number) {
    if (disposed) return;
    const dt = Math.max(0, Math.min((now - previous) / 1000, 0.05)); previous = now;
    if (!state.paused && !motion.matches) elapsed += dt * (0.35 + T.MathUtils.clamp(state.energyNorm, 0, 1) * 1.4);
    if (resetting) {
      const alpha = motion.matches ? 1 : 1 - Math.exp(-dt * 7);
      const home = homePosition();
      camera.position.lerp(home, alpha); controls.target.lerp(TARGET, alpha);
      if (camera.position.distanceToSquared(home) < 0.00001 && controls.target.distanceToSquared(TARGET) < 0.00001) resetting = false;
    }
    controls.update(); apparatus.animate(elapsed, state, renderer.getPixelRatio());
    renderer.render(scene, camera); frame = requestAnimationFrame(render);
  }
  frame = requestAnimationFrame(render);
  return {
    update(next) {
      if (disposed) return;
      if (next.svgFamily !== state.svgFamily || next.conductor !== state.conductor) {
        scene.remove(apparatus.group); apparatus.dispose(); apparatus = assembly(next); scene.add(apparatus.group);
      }
      state = { ...next };
      apparatus.animate(elapsed, state, renderer.getPixelRatio());
      renderer.render(scene, camera);
    },
    resetCamera() { if (!disposed) { controls.update(); resetting = true; } },
    dispose() {
      if (disposed) return;
      disposed = true; cancelAnimationFrame(frame); observer.disconnect();
      controls.removeEventListener('start', cancelReset); controls.dispose();
      scene.remove(apparatus.group); apparatus.dispose(); release(scene);
      scene.environment = null; environment.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}

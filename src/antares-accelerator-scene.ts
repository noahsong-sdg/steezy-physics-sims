import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { metalStudioEnvironment } from './metal-studio-environment.js';
import { fitAntaresCamera } from './antares-scene.js';
import type { AcceleratorConcept } from './antares-accelerator.js';
/** Generic teaching hardware. Coordinates and finishes are not company specifications. */
export function buildAcceleratorBeamline() {
  const root = new T.Group(),
    picks: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
  const groups = new Map<AcceleratorConcept, T.Group>();
  const metal = new T.MeshStandardMaterial({ color: 0x555d66, metalness: 1, roughness: 0.26 });
  const copper = new T.MeshStandardMaterial({ color: 0x8e6950, metalness: 1, roughness: 0.3 });
  function part(
    id: AcceleratorConcept,
    g: T.BufferGeometry,
    x: number,
    y = 0,
    z = 0,
    coil = false,
  ) {
    let group = groups.get(id);
    if (!group) {
      group = new T.Group();
      groups.set(id, group);
      root.add(group);
    }
    const mesh = new T.Mesh(g, (coil ? copper : metal).clone());
    mesh.position.set(x, y, z);
    mesh.userData.concept = id;
    group.add(mesh);
    picks.push(mesh);
    return mesh;
  }
  function ring(id: AcceleratorConcept, x: number, radius: number, tube: number) {
    const mesh = part(id, new T.TorusGeometry(radius, tube, 12, 64), x);
    mesh.rotation.y = Math.PI / 2;
    return mesh;
  }
  for (const [id, start, end] of [
    ['electric', -3.4, -0.9],
    ['vacuum', -0.7, 1.4],
    ['magnetic', 1.6, 3.5],
  ] as const) {
    const pipe = part(
      id,
      new T.CylinderGeometry(0.24, 0.24, end - start, 48, 1, true),
      (start + end) / 2,
    );
    pipe.rotation.z = Math.PI / 2;
    for (const x of [start, end]) {
      ring(id, x, 0.33, 0.08);
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        const bolt = part(
          id,
          new T.CylinderGeometry(0.034, 0.034, 0.08, 6),
          x,
          0.33 * Math.sin(a),
          0.33 * Math.cos(a),
        );
        bolt.rotation.z = Math.PI / 2;
      }
    }
    for (const x of [start + 0.3, end - 0.3]) {
      part(id, new T.BoxGeometry(0.16, 0.7, 0.16), x, -0.6);
      part(id, new T.BoxGeometry(0.48, 0.08, 0.65), x, -0.96);
    }
  }
  for (let i = 0; i < 6; i++) ring('electric', -3.15 + i * 0.4, 0.43, 0.09);
  const pump = part('vacuum', new T.CylinderGeometry(0.26, 0.3, 0.55, 32), 0.4, -0.48);
  pump.name = 'vacuum-pump';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    part(
      'magnetic',
      new T.BoxGeometry(1.15, 0.085, 0.12),
      2.55,
      0.43 * Math.sin(a),
      0.43 * Math.cos(a),
      true,
    ).rotation.x = -a;
  }
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.018, 0.018, 7.8, 12),
    new T.MeshBasicMaterial({ color: 0xedb568 }),
  );
  beam.rotation.z = Math.PI / 2;
  beam.name = 'illustrative-beam-axis';
  root.add(beam);
  function select(id: AcceleratorConcept) {
    for (const mesh of picks) {
      mesh.material.emissive.setHex(mesh.userData.concept === id ? 0x927243 : 0);
      mesh.material.emissiveIntensity = 0.12;
    }
  }
  select('electric');
  return { root, picks, groups, select };
}
export function createAcceleratorScene(
  canvas: HTMLCanvasElement,
  onSelect: (id: AcceleratorConcept) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x08090b);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 100),
    model = buildAcceleratorBeamline();
  scene.add(model.root);
  let environment = metalStudioEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.85;
  scene.add(new T.HemisphereLight(0xe9f1ff, 0x17120e, 0.12));
  const key = new T.DirectionalLight(0xf4f6ff, 2.5);
  key.position.set(-3, 5, -4);
  scene.add(key);
  const rim = new T.DirectionalLight(0xe4c9a0, 0.3);
  rim.position.set(2, -1, -4);
  scene.add(rim);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  let dirty = true;
  function home() {
    const fit = fitAntaresCamera(new T.Box3().setFromObject(model.root), camera.aspect, 'assembly');
    camera.position.copy(fit.position);
    controls.target.copy(fit.target);
    controls.update();
    dirty = true;
  }
  const resize = new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    home();
  });
  resize.observe(canvas);
  controls.addEventListener('change', () => {
    dirty = true;
  });
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  let down = [0, 0];
  canvas.addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY];
  });
  canvas.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(model.picks)[0];
    if (hit) onSelect(hit.object.userData.concept as AcceleratorConcept);
  });
  canvas.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-'].includes(e.key)) return;
    e.preventDefault();
    const offset = camera.position.clone().sub(controls.target);
    if (e.key === '+' || e.key === '-') offset.multiplyScalar(e.key === '+' ? 0.9 : 1.1);
    else
      offset.applyAxisAngle(
        new T.Vector3(
          e.key === 'ArrowUp' || e.key === 'ArrowDown' ? 1 : 0,
          e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? 1 : 0,
          0,
        ),
        e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 0.1 : -0.1,
      );
    camera.position.copy(controls.target).add(offset);
    dirty = true;
  });
  canvas.addEventListener('webglcontextlost', () => environment.dispose());
  canvas.addEventListener('webglcontextrestored', () => {
    environment = metalStudioEnvironment(renderer);
    scene.environment = environment.texture;
    const size = renderer.getSize(new T.Vector2());
    renderer.setViewport(0, 0, size.x, size.y);
    dirty = true;
  });
  renderer.setAnimationLoop(() => {
    controls.update();
    if (dirty) {
      dirty = false;
      renderer.render(scene, camera);
    }
  });
  return {
    select(id: AcceleratorConcept) {
      model.select(id);
      canvas.dataset.concept = id;
      dirty = true;
    },
    home,
  };
}

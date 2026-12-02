import * as T from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const orbitKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-'];

/** Arrow keys orbit the camera around its target; + and - zoom. */
export function addOrbitKeys(
  canvas: HTMLCanvasElement,
  camera: T.PerspectiveCamera,
  controls: OrbitControls,
  onMove: () => void,
) {
  canvas.addEventListener('keydown', (event) => {
    const { key } = event;
    if (!orbitKeys.includes(key)) return;
    event.preventDefault();
    const offset = camera.position.clone().sub(controls.target);
    if (key === '+' || key === '-') offset.multiplyScalar(key === '+' ? 0.9 : 1.1);
    else {
      const vertical = key === 'ArrowUp' || key === 'ArrowDown';
      const angle = key === 'ArrowLeft' || key === 'ArrowUp' ? 0.1 : -0.1;
      offset.applyAxisAngle(new T.Vector3(vertical ? 1 : 0, vertical ? 0 : 1, 0), angle);
    }
    camera.position.copy(controls.target).add(offset);
    onMove();
  });
}

/** Keep the renderer and camera matched to the canvas size. */
export function fitRendererToCanvas(
  canvas: HTMLCanvasElement,
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  onResize: () => void,
) {
  const observer = new ResizeObserver(() => {
    // A hidden or collapsed canvas has no aspect ratio. Keep the last frame until it has a size again.
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    onResize();
  });
  observer.observe(canvas);
  return observer;
}

/** Call onPick with a ray through a click. A drag that moves more than 5 px is an orbit, so it picks nothing. */
export function addClickPicking(
  canvas: HTMLCanvasElement,
  camera: T.Camera,
  onPick: (ray: T.Raycaster) => void,
) {
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  let down: [number, number] = [0, 0];
  canvas.addEventListener('pointerdown', (event) => {
    down = [event.clientX, event.clientY];
  });
  canvas.addEventListener('pointerup', (event) => {
    if (Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 5) return;
    const box = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    onPick(ray);
  });
}

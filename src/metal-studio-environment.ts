import * as T from 'three';
/** Narrow studio strips retain bright metal edges and dark cavities. */
export function metalStudioEnvironment(renderer: T.WebGLRenderer) {
  const pmrem = new T.PMREMGenerator(renderer),
    studio = new T.Scene();
  studio.background = new T.Color(0x08090b);
  const panels: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  function softbox(
    color: number,
    intensity: number,
    width: number,
    height: number,
    position: [number, number, number],
  ) {
    const panel = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
    );
    panel.material.color.multiplyScalar(intensity);
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
    panels.push(panel);
  }
  softbox(0xf4f6ff, 8, 0.55, 8, [-4, 4, -3]);
  softbox(0xffffff, 3.4, 0.8, 7, [4, 5, 2]);
  softbox(0xe4c9a0, 0.9, 1.4, 5, [1, -3, -4]);
  softbox(0xdce3ed, 0.18, 3, 4, [7, 5, -8]);
  const target = pmrem.fromScene(studio, 0.06);
  for (const panel of panels) {
    panel.geometry.dispose();
    panel.material.dispose();
  }
  pmrem.dispose();
  return target;
}

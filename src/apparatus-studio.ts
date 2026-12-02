import * as THREE from 'three';

/** Small reflection cards give metal a dark studio finish without an HDR image. */
export function createApparatusStudio() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0);
  const geometry = new THREE.PlaneGeometry(1, 1),
    materials: THREE.MeshBasicMaterial[] = [];
  const cards: [number, number, number, number, number, number, number][] = [
    [2, 4, 3, 5, 0.4, 0xdceaff, 7],
    [-4, 2, 2, 3, 0.6, 0xfff4e5, 3],
    [3, 0.2, -2, 3, 0.5, 0xffa861, 5],
  ];
  for (const [x, y, z, width, height, colour, strength] of cards) {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colour).multiplyScalar(strength),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    materials.push(material);
    const card = new THREE.Mesh(geometry, material);
    card.position.set(x, y, z);
    card.scale.set(width, height, 1);
    card.lookAt(0, 0, 0);
    scene.add(card);
  }
  return {
    scene,
    dispose() {
      geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

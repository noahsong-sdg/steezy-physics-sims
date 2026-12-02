import * as THREE from 'three';
import type { FuelConfig } from './fuel-centrifuge.js';

/** Schematic external discharge wiring. B is prescribed separately, not inferred from coil current. */
export function createFuelCircuit(c: Pick<FuelConfig, 'radiusM' | 'pair'>) {
  const R = c.radiusM,
    s = (R / 0.12) * (c.pair === 'lithium' ? 1.12 : 1),
    group = new THREE.Group();
  group.name = 'Discharge circuit';
  const purpose =
    'Conventional current: supply + → wall anode → gas → inner cathode → supply −. External wiring is schematic. B and radial current are independent specified inputs.';
  group.userData = {
    componentId: 'electrodes',
    purpose,
    materialBasis: 'Assumed insulated copper leads and DC current source. Ratings are unknown.',
    geometryBasis:
      'Schematic external circuit connections. This drawing does not specify manufactured wiring or electrical ratings.',
  };
  const caseMaterial = new THREE.MeshStandardMaterial({
      color: 0x26332e,
      metalness: 0.45,
      roughness: 0.5,
    }),
    wire = new THREE.MeshStandardMaterial({ color: 0x3b4842, roughness: 0.72 }),
    contact = new THREE.MeshStandardMaterial({ color: 0xb97946, metalness: 1, roughness: 0.38 });
  const at: [number, number, number] = [-R * 1.8, -R * 0.9, -R * 0.5],
    body = new THREE.Mesh(new THREE.BoxGeometry(R * 0.75, R * 0.45, R * 0.45), caseMaterial);
  body.position.set(...at);
  body.name = 'Prescribed discharge current source';
  group.add(body);
  for (const sign of [-1, 1]) {
    const x = at[0] + sign * R * 0.22,
      terminal: [number, number, number] = [x, at[1] + R * 0.24, at[2]],
      endpoint = [
        sign * 0.62 * R * (c.pair === 'lithium' ? 1.12 : 1),
        -R * 0.84 * (c.pair === 'lithium' ? 1.12 : 1),
        -0.065 * s,
      ];
    const path = new THREE.CatmullRomCurve3(
      [terminal, [x, -R * 0.55, -R * 0.5], [endpoint[0], -R * 0.55, -R * 0.5], endpoint].map(
        (p) => new THREE.Vector3(p[0], p[1], p[2]),
      ),
    );
    const lead = new THREE.Mesh(new THREE.TubeGeometry(path, 40, R * 0.013, 8, false), wire);
    lead.name = sign > 0 ? 'Positive lead to wall anode' : 'Cathode return lead';
    group.add(lead);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(R * 0.025, 12, 8), contact);
    pin.position.set(...terminal);
    pin.name = sign > 0 ? 'Positive supply terminal' : 'Negative supply terminal';
    group.add(pin);
    for (const vertical of sign > 0 ? [false, true] : [false]) {
      const mark = new THREE.Mesh(
        new THREE.BoxGeometry(
          vertical ? R * 0.009 : R * 0.06,
          R * 0.009,
          vertical ? R * 0.06 : R * 0.009,
        ),
        contact,
      );
      mark.position.set(x, at[1] + R * 0.235, at[2] + R * 0.08);
      group.add(mark);
    }
  }
  group.traverse((node) => {
    node.userData = { ...group.userData, ...node.userData };
  });
  group.visible = false;
  return group;
}

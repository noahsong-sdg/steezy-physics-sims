import * as THREE from 'three';
import type { FuelConfig } from './fuel-centrifuge.js';

export type FuelDriveConfig = Pick<
  FuelConfig,
  'radiusM' | 'lengthM' | 'currentA' | 'magneticT' | 'driveInnerFraction'
>;
export type FuelDriveLayer = 'B' | 'J' | 'force';
export type FuelDriveSelection = FuelDriveLayer | 'all' | 'off';
type VectorTuple = [number, number, number];

/** Inward conventional current and +z field give positive azimuthal torque.
 * This is the solver's prescribed axisymmetric annulus, not a Maxwell solution.
 */
export function fuelDriveAt(config: FuelDriveConfig, radiusM: number, angle = 0) {
  const { radiusM: R, lengthM: L, currentA: I, magneticT: B, driveInnerFraction: f } = config;
  if (
    ![R, L, I, B, f, radiusM, angle].every(Number.isFinite) ||
    R <= 0 ||
    L <= 0 ||
    I < 0 ||
    B < 0 ||
    f <= 0 ||
    f >= 1 ||
    radiusM < f * R ||
    radiusM > R
  )
    throw new RangeError('Sample must lie in the prescribed drive annulus.');
  const jr = -I / (2 * Math.PI * radiusM * L),
    force = -jr * B;
  return {
    currentA: I,
    currentDensityAM2: jr,
    fieldT: B,
    forceDensityNM3: force,
    current: [jr * Math.cos(angle), jr * Math.sin(angle), 0] as VectorTuple,
    field: [0, 0, B] as VectorTuple,
    force: [-force * Math.sin(angle), force * Math.cos(angle), 0] as VectorTuple,
    torqueNm: (I * B * (R ** 2 - (f * R) ** 2)) / 2,
  };
}

export function createFuelDrive(config: FuelDriveConfig) {
  const { radiusM: R, lengthM: L, driveInnerFraction: f } = config,
    group = new THREE.Group(),
    layers: Record<FuelDriveLayer, THREE.Group> = {
      B: new THREE.Group(),
      J: new THREE.Group(),
      force: new THREE.Group(),
    };
  group.name = 'Prescribed electromagnetic drive';
  group.userData = {
    nonPickable: true,
    quantitativeOnly: true,
    scope:
      'Uniform axial B; Jr = −I/(2πrL) in a specified annulus. Fixed-length arrows show directions. The model does not calculate field lines.',
  };
  for (const name of ['B', 'J', 'force'] as const) {
    layers[name].name = name;
    group.add(layers[name]);
  }
  const colors = { B: 0x6fcaff, J: 0xffc06a, force: 0xff6868 };
  function arrow(
    layer: FuelDriveLayer,
    position: VectorTuple,
    vector: VectorTuple,
    length: number,
    value: number,
    unit: string,
  ) {
    const direction = new THREE.Vector3(...vector);
    if (direction.lengthSq() === 0) return;
    const head = Math.min(R * 0.1, length * 0.35),
      glyph = new THREE.ArrowHelper(
        direction.normalize(),
        new THREE.Vector3(...position),
        length,
        colors[layer],
        head,
        Math.min(R * 0.085, length * 0.28),
      );
    // ArrowHelper constructs its cone with one MeshBasicMaterial; its declaration widens this to Mesh.
    const cone = glyph.cone as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    // ArrowHelper shares global geometries; each accepted/pinned scene owns disposal.
    glyph.line.geometry = glyph.line.geometry.clone();
    cone.geometry = cone.geometry.clone();
    const width = Math.min(R * 0.025, length * 0.12),
      shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(width, width, length - head, 8),
        new THREE.MeshBasicMaterial({ color: colors[layer], toneMapped: false }),
      );
    shaft.position.y = Math.max(length - head, 0) / 2;
    glyph.add(shaft);
    glyph.line.visible = false;
    cone.material.toneMapped = false;
    glyph.traverse((node) => {
      node.userData.quantitativeOnly = true;
      // Direction arrows must stay visible through hardware, like the gas-motion diagnostics.
      if (node instanceof THREE.Mesh || node instanceof THREE.Line) {
        node.renderOrder = 3;
        const materials = node.material as THREE.Material | THREE.Material[];
        for (const material of Array.isArray(materials) ? materials : [materials]) {
          material.depthTest = false;
          material.depthWrite = false;
          material.transparent = true;
        }
      }
    });
    glyph.userData = { physicalMagnitude: value, unit, directionOnly: true };
    layers[layer].add(glyph);
  }
  const r = (R * (f + 1)) / 2;
  for (let station = 0; station < 2; station++)
    for (let i = 0; i < 8; i++) {
      const angle = ((i + station / 2) * Math.PI) / 4;
      const s = fuelDriveAt({ ...config, currentA: config.currentA || 1 }, r, angle),
        position: VectorTuple = [
          r * Math.cos(angle),
          r * Math.sin(angle),
          L * (0.3 + station * 0.44),
        ];
      arrow('J', position, s.current, R * (1 - f) * 0.4, Math.abs(s.currentDensityAM2), 'A/m²');
      arrow(
        'force',
        position,
        s.force,
        R * Math.min(0.25, Math.sqrt(1 - (r / R) ** 2) * 0.8),
        s.forceDensityNM3,
        'N/m³',
      );
      arrow(
        'B',
        [position[0], position[1], L * (0.12 + station * 0.44)],
        s.field,
        L * 0.32,
        s.fieldT,
        'T',
      );
    }
  let state = fuelDriveAt(config, r),
    selectedLayer: FuelDriveSelection = 'all';
  group.userData.torqueNm = state.torqueNm;
  function refresh() {
    for (const [key, layer] of Object.entries(layers))
      layer.visible =
        (selectedLayer === 'all' || selectedLayer === key) && (key === 'B' || state.currentA > 0);
    group.visible = selectedLayer !== 'off';
  }
  refresh();
  return {
    group,
    get state() {
      return state;
    },
    setCurrent(currentA: number) {
      state = fuelDriveAt({ ...config, currentA }, r);
      group.userData.torqueNm = state.torqueNm;
      for (const key of ['J', 'force'] as const)
        for (const glyph of layers[key].children)
          glyph.userData.physicalMagnitude =
            key === 'J' ? Math.abs(state.currentDensityAM2) : state.forceDensityNM3;
      refresh();
    },
    setLayer(value: FuelDriveSelection) {
      if (!['all', 'B', 'J', 'force', 'off'].includes(value))
        throw new RangeError('Unknown drive layer.');
      selectedLayer = value;
      refresh();
    },
  };
}

export type FuelDrive = ReturnType<typeof createFuelDrive>;
export type FuelDriveState = ReturnType<typeof fuelDriveAt>;

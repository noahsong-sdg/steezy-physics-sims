/**
 * Studio-Grade Three.js 3D Engineering Stage for the IPR 14-MeV D-T Accelerator.
 *
 * Visual & Ergonomic Polish (V3):
 *  - Glare-free museum/CAD lighting (GTAOPass contact shadows + soft PMREM IBL, zero specular blowout)
 *  - Hold SPACE + drag to physically pan/move through 3D space (orbit when Space is released)
 *  - 8 live physical animations:
 *      1. Real CAD rotating copper/TiT target disc & clamps (stops in Stationary Target mode)
 *      2. Real CAD 6-blade HV deck chiller fan spinning continuously
 *      3. Real CAD LEBT X-Y emittance slit actuator gently scanning
 *      4. HV power pulses climbing the Cockcroft-Walton ladder & flowing through the 4-in conduit
 *      5. 2.45 GHz microwave pulses traveling down WR340 waveguide into swirling ECRIS plasma
 *      6. D+ bunches bending 90 deg while D2+ & D3+ peel off onto sqrt(2)R / sqrt(3)R arcs into dump
 *      7. Ion bunches accelerating 3x through the 4x 75 kV NEC column with rippling stage rings
 *      8. 4x TMP pumping rotors + bidirectional optical-fiber packets + 14.1 MeV neutrons & 150 deg alpha
 */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {SOTA_BY_ID, type SotaId} from './sota-alternatives.js';
import {createSotaFxRig, type SotaFxRig} from './sota-stage-fx.js';

export type StageLens = 'hardware' | 'potential' | 'beam' | 'vacuum';
export type ClipAxis = 'none' | 'x' | 'y' | 'z';
export type StageModelId = 'ipr' | SotaId;

export interface CameraTarget {
  readonly position: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

export interface StageState {
  lens: StageLens;
  selectedId: string | null;
  isolateSelected: boolean;
  explodeAmount: number;
  clipAxis: ClipAxis;
  clipValue: number;
  massSeparationEnabled: boolean;
  accelKV: number;
  beamCurrentMA: number;
  rotatingTarget: boolean;
  showCallouts: boolean;
  paused: boolean;
}

export interface StageCallbacks {
  onSelect?: (componentId: string | null) => void;
  onHover?: (componentId: string | null) => void;
  onLoaded?: () => void;
  onError?: (err: unknown) => void;
}

export interface AcceleratorStageHandle {
  setState(patch: Partial<StageState>): void;
  setModel(modelId: StageModelId): void;
  setPanMode(enabled: boolean): void;
  flyTo(pose: CameraTarget, durationMs?: number): void;
  focusComponent(componentId: string): void;
  resetCamera(): void;
  dispose(): void;
}

const AXIS_Y = 2.818;
const DECK_Y = 1.205;

export const OVERVIEW_CAMERA: CameraTarget = {
  position: [2.6, 5.7, -14.6],
  target: [1.35, 1.82, 0.0],
};

export const COMPONENT_CAMERAS: Record<string, CameraTarget> = {
  'isolation-transformer': {position: [-6.6, 3.6, -4.6], target: [-3.75, 1.45, -0.2]},
  'hvps':                  {position: [-6.6, 3.9, 4.8],  target: [-3.55, 1.65, 1.85]},
  'hv-support':            {position: [-4.4, 1.75, -5.8], target: [-0.65, 0.92, -0.2]},
  'bleeder-resistor':      {position: [3.1, 1.65, -4.5], target: [1.22, 0.72, -1.92]},
  'hv-deck':               {position: [-4.6, 5.2, -7.4], target: [-0.65, 2.05, -0.2]},
  'ecris':                 {position: [-3.2, 4.2, -4.7], target: [-1.4, 2.82, -1.15]},
  'bending-magnet':        {position: [-2.8, 5.4, -3.5], target: [-1.15, 2.82, -0.35]},
  'lebt-bds':              {position: [-0.4, 4.5, -3.4], target: [-0.42, 2.82, 0.0]},
  'lebt-quads':            {position: [1.4, 4.4, -3.2],  target: [0.52, 2.82, 0.0]},
  'accel-column':          {position: [2.0, 3.7, -3.0],  target: [1.93, 2.82, 0.0]},
  'mebt-bds':              {position: [3.2, 3.8, -3.4],  target: [3.12, 2.82, 0.0]},
  'mebt-quads':            {position: [4.5, 3.8, -3.2],  target: [4.13, 2.82, 0.0]},
  'switching-magnet':      {position: [5.4, 3.8, -3.1],  target: [5.12, 2.82, 0.0]},
  'tritium-target':        {position: [7.9, 4.0, -3.2],  target: [6.25, 2.82, 0.0]},
  'vacuum-system':         {position: [1.8, 2.4, -6.8],  target: [1.6, 1.75, 0.1]},
  'control-system':        {position: [3.2, 4.4, 5.9],   target: [1.7, 2.05, 1.25]},
  'neutron-diagnostics':   {position: [4.0, 4.3, -4.3],  target: [5.35, 2.75, -0.45]},
  'beamline-hardware':     {position: [4.6, 3.8, -7.2],  target: [3.2, 1.85, 0.1]},
};

const CALLOUT_PINS: readonly {id: string; num: string; label: string; pos: readonly [number, number, number]}[] = [
  {id: 'isolation-transformer', num: '1',  label: '350 kV Isolation Transformers', pos: [-3.75, 2.65, -0.25]},
  {id: 'hvps',                  num: '2',  label: '300 kV Cockcroft–Walton HVPS', pos: [-3.55, 3.22, 1.85]},
  {id: 'ecris',                 num: '3',  label: '2.45 GHz ECRIS + Solenoid',     pos: [-1.40, 3.38, -1.25]},
  {id: 'bending-magnet',        num: '4',  label: '90° Bending Magnet',            pos: [-1.18, 3.48, -0.22]},
  {id: 'hv-support',            num: '5',  label: '7× Twin Insulators (150 kV)',   pos: [-0.65, 0.65, -1.72]},
  {id: 'bleeder-resistor',      num: '6',  label: 'Bleeder Resistor',              pos: [1.22, 1.38, -1.92]},
  {id: 'hv-deck',               num: '7',  label: '300 kV HV Deck & Corona Rings', pos: [-0.65, 3.98, 1.45]},
  {id: 'lebt-bds',              num: '8',  label: 'LEBT Diagnostics',              pos: [-0.42, 3.48, 0.0]},
  {id: 'lebt-quads',            num: '9',  label: 'LEBT Quad Triplet',             pos: [0.52, 3.25, 0.0]},
  {id: 'accel-column',          num: '10', label: '4× 75 kV NEC Column',           pos: [1.93, 3.32, 0.0]},
  {id: 'mebt-bds',              num: '11', label: 'MEBT Diagnostics & Valve',      pos: [3.12, 3.48, 0.0]},
  {id: 'mebt-quads',            num: '12', label: 'MEBT Quad Triplet',             pos: [4.13, 3.25, 0.0]},
  {id: 'switching-magnet',      num: '13', label: 'Switching Magnet',              pos: [5.12, 3.38, 0.0]},
  {id: 'tritium-target',        num: '14', label: 'Rotating 270 Ci TiT Target',    pos: [6.35, 3.48, 0.0]},
  {id: 'control-system',        num: 'C',  label: '3-Potential Fiber Controls',    pos: [1.80, 3.38, 1.30]},
  {id: 'neutron-diagnostics',   num: 'D',  label: 'AAD (200 cm, 150°) & He-3',     pos: [4.65, 3.18, -0.95]},
];

const POTENTIAL_COLORS: Record<string, {color: number; emissive: number; intensity: number}> = {
  'isolation-transformer': {color: 0xdc5a37, emissive: 0x9a2c14, intensity: 0.22},
  'hvps':                  {color: 0xe14b65, emissive: 0x9f1239, intensity: 0.28},
  'hv-deck':               {color: 0xea7a26, emissive: 0x9a3412, intensity: 0.18},
  'ecris':                 {color: 0xec8636, emissive: 0x9a3412, intensity: 0.22},
  'bending-magnet':        {color: 0xec8636, emissive: 0x9a3412, intensity: 0.18},
  'lebt-bds':              {color: 0xec8636, emissive: 0x9a3412, intensity: 0.18},
  'lebt-quads':            {color: 0xec8636, emissive: 0x9a3412, intensity: 0.18},
  'hv-support':            {color: 0xe0b528, emissive: 0x854d0e, intensity: 0.18},
  'bleeder-resistor':      {color: 0xe0b528, emissive: 0x854d0e, intensity: 0.24},
  'accel-column':          {color: 0xe6ac28, emissive: 0x92400e, intensity: 0.28},
  'control-system':        {color: 0x389fd8, emissive: 0x075985, intensity: 0.20},
  'mebt-bds':              {color: 0x3874d8, emissive: 0x1e3a8a, intensity: 0.14},
  'mebt-quads':            {color: 0x3874d8, emissive: 0x1e3a8a, intensity: 0.14},
  'switching-magnet':      {color: 0x3874d8, emissive: 0x1e3a8a, intensity: 0.14},
  'tritium-target':        {color: 0x2a60c8, emissive: 0x1e3a8a, intensity: 0.14},
  'vacuum-system':         {color: 0x56657a, emissive: 0x1e293b, intensity: 0.10},
  'neutron-diagnostics':   {color: 0x389fd8, emissive: 0x075985, intensity: 0.14},
  'beamline-hardware':     {color: 0x435166, emissive: 0x1e293b, intensity: 0.08},
};

function makeBrushedMetalTexture(doc: Document): THREE.CanvasTexture | null {
  try {
    const c = doc.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const shade = 122 + Math.floor(((Math.sin(y * 1.7) * 43758.5453) % 1 + 1) * 14);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    return tex;
  } catch {
    return null;
  }
}

function makeHallFloorTexture(doc: Document): THREE.CanvasTexture | null {
  try {
    const c = doc.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#0c111a';
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 18; i++) {
      const p = (i / 18) * 1024;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(1024, p); ctx.stroke();
    }
    const toPxX = (x: number) => ((x + 7.5) / 18) * 1024;
    const toPxZ = (z: number) => ((z + 9.0) / 18) * 1024;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
    ctx.lineWidth = 4.5;
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(toPxX(-4.6), toPxZ(-2.5), toPxX(1.6) - toPxX(-4.6), toPxZ(2.7) - toPxZ(-2.5));
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(toPxX(-1.4), toPxZ(-2.2));
    ctx.lineTo(toPxX(-1.4), toPxZ(0));
    ctx.lineTo(toPxX(7.2), toPxZ(0));
    ctx.stroke();
    const ox = toPxX(-4.8), oz = toPxZ(-3.2);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ox - 11, oz - 11); ctx.lineTo(ox + 11, oz + 11);
    ctx.moveTo(ox + 11, oz - 11); ctx.lineTo(ox - 11, oz + 11);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  } catch {
    return null;
  }
}

interface MeshRecord {
  readonly mesh: THREE.Mesh;
  readonly componentId: string;
  readonly animRole: string;
  readonly basePosition: THREE.Vector3;
  readonly explodeOffset: THREE.Vector3;
  readonly baseMaterial: THREE.MeshStandardMaterial;
  readonly worldBox: THREE.Box3;
}

export function createAcceleratorStage(
  host: HTMLElement,
  modelUrl: string,
  initial: StageState,
  callbacks: StageCallbacks = {},
): AcceleratorStageHandle {
  const doc = host.ownerDocument;
  const state: StageState = {...initial};

  const canvas = doc.createElement('canvas');
  canvas.className = 'bf-stage-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '3D IPR 14-MeV D-T Accelerator model. Drag to orbit, hold Space and drag to move through space, scroll to zoom.');
  const pinLayer = doc.createElement('div');
  pinLayer.className = 'bf-pin-layer';
  const statusEl = doc.createElement('div');
  statusEl.className = 'bf-stage-status';
  statusEl.textContent = 'Loading 3D CAD assembly…';
  host.replaceChildren(canvas, pinLayer, statusEl);

  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'default'});
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // Re-bake shadows only when geometry/model/clip/explode changes!
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070a10');
  scene.fog = new THREE.FogExp2('#070a10', 0.015);

  // Calm, controlled studio IBL — direct hardware MSAA, zero SSAO/post-processing overhead
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.05);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.44;
  roomEnv.dispose();
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0b1120, 0.28));
  const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.08);
  keyLight.position.set(8.5, 13.5, -5.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -9.5;
  keyLight.shadow.camera.right = 9.5;
  keyLight.shadow.camera.top = 7.5;
  keyLight.shadow.camera.bottom = -7.5;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 34;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.90);
  rimLight.position.set(-7.5, 6.2, 8.5);
  scene.add(rimLight);

  const warmKicker = new THREE.DirectionalLight(0xfdba74, 0.36);
  warmKicker.position.set(-6.0, 2.5, -5.0);
  scene.add(warmKicker);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 120);
  camera.position.set(...OVERVIEW_CAMERA.position);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.085;
  controls.screenSpacePanning = true;
  controls.panSpeed = 1.25;
  controls.minDistance = 0.9;
  controls.maxDistance = 26;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.target.set(...OVERVIEW_CAMERA.target);
  controls.update();

  // Painted hall floor
  const floorTex = makeHallFloorTexture(doc);
  const brushedTex = makeBrushedMetalTexture(doc);
  const floorPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshStandardMaterial({
      color: floorTex ? 0xffffff : 0x0c111a,
      map: floorTex ?? undefined,
      metalness: 0.12,
      roughness: 0.68,
    }),
  );
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.position.set(1.5, -0.002, 0);
  floorPlane.receiveShadow = true;
  scene.add(floorPlane);

  const alignGroup = new THREE.Group();
  const alignPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 3.2),
    new THREE.MeshBasicMaterial({color: 0x38bdf8, transparent: true, opacity: 0.04, side: THREE.DoubleSide, depthWrite: false}),
  );
  alignPlane.rotation.x = -Math.PI / 2;
  alignPlane.position.set(2.0, AXIS_Y, -0.2);
  alignGroup.add(alignPlane);
  const laserMat = new THREE.LineBasicMaterial({color: 0x22d3ee, transparent: true, opacity: 0.55});
  alignGroup.add(
    new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.4, AXIS_Y, -1.8), new THREE.Vector3(-1.4, AXIS_Y, 0.3)]), laserMat),
    new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.6, AXIS_Y, 0), new THREE.Vector3(6.6, AXIS_Y, 0)]), laserMat),
  );
  scene.add(alignGroup);

  // =========================================================================
  // 8 LIVE PHYSICAL ANIMATION LAYERS
  // =========================================================================
  const beamGroup = new THREE.Group();
  const potentialGroup = new THREE.Group();
  const vacuumGroup = new THREE.Group();
  const ambientMotionGroup = new THREE.Group(); // always-on subtle physical motion (HV power, fiber, TMP rotors, MW)
  scene.add(beamGroup, potentialGroup, vacuumGroup, ambientMotionGroup);

  const makeGlowTube = (pts: THREE.Vector3[], radius: number, colorHex: number, opacity = 0.85) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geom = new THREE.TubeGeometry(curve, Math.max(24, pts.length * 4), radius, 12, false);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: opacity < 1, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    return {mesh: new THREE.Mesh(geom, mat), curve};
  };

  // 1) Pure D+ beam trajectory + 2) D2+/D3+ separation arcs + moving molecular dump bunches!
  const dPlusPts: THREE.Vector3[] = [
    new THREE.Vector3(-1.40, AXIS_Y, -1.42),
    new THREE.Vector3(-1.40, AXIS_Y, -0.45),
  ];
  for (let i = 1; i <= 14; i++) {
    const th = -Math.PI / 2 + (Math.PI / 2) * (i / 14);
    dPlusPts.push(new THREE.Vector3(-0.95 + 0.45 * Math.sin(th), AXIS_Y, -0.45 + 0.45 * Math.cos(th)));
  }
  dPlusPts.push(
    new THREE.Vector3(0.52, AXIS_Y, 0),
    new THREE.Vector3(1.93, AXIS_Y, 0),
    new THREE.Vector3(4.13, AXIS_Y, 0),
    new THREE.Vector3(6.21, AXIS_Y, 0),
  );
  const {mesh: dPlusCore, curve: dPlusCurve} = makeGlowTube(dPlusPts, 0.014, 0x38bdf8, 0.9);
  const {mesh: dPlusHalo} = makeGlowTube(dPlusPts, 0.040, 0x0ea5e9, 0.22);
  beamGroup.add(dPlusCore, dPlusHalo);

  const molGroup = new THREE.Group();
  const buildSpeciesArc = (radius: number, maxAngle: number, color: number) => {
    const pts: THREE.Vector3[] = [new THREE.Vector3(-1.40, AXIS_Y, -1.30), new THREE.Vector3(-1.40, AXIS_Y, -0.45)];
    for (let i = 1; i <= 10; i++) {
      const th = -Math.PI / 2 + maxAngle * (i / 10);
      pts.push(new THREE.Vector3(-1.40 + radius * (1 + Math.sin(th)), AXIS_Y, -0.45 + radius * Math.cos(th)));
    }
    return makeGlowTube(pts, 0.013, color, 0.85);
  };
  const d2Arc = buildSpeciesArc(0.636, 0.64, 0xf59e0b);
  const d3Arc = buildSpeciesArc(0.779, 0.48, 0xef4444);
  molGroup.add(d2Arc.mesh, d3Arc.mesh);
  // Animated D2+ & D3+ bunches visibly peeling off into the outer beam dump!
  const molPulsesD2 = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.026, 8, 8),
    new THREE.MeshBasicMaterial({color: 0xfbbf24, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false}),
    6,
  );
  const molPulsesD3 = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.024, 8, 8),
    new THREE.MeshBasicMaterial({color: 0xf87171, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false}),
    6,
  );
  molGroup.add(molPulsesD2, molPulsesD3);
  beamGroup.add(molGroup);

  // Vertical dipole B-field lines inside 90-deg magnet
  const bFieldMat = new THREE.LineBasicMaterial({color: 0xa78bfa, transparent: true, opacity: 0.65});
  for (let i = 0; i < 6; i++) {
    const th = -Math.PI * 0.44 + (Math.PI * 0.38) * (i / 5);
    const bx = -0.95 + 0.45 * Math.sin(th);
    const bz = -0.45 + 0.45 * Math.cos(th);
    beamGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(bx, AXIS_Y - 0.09, bz), new THREE.Vector3(bx, AXIS_Y + 0.09, bz)]),
      bFieldMat,
    ));
  }

  // Accelerating D+ ion bunches (slow in LEBT, stretching & accelerating 3x through the 300 kV NEC column!)
  const pulseCount = 28;
  const ionPulses = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.030, 10, 10),
    new THREE.MeshBasicMaterial({color: 0xe0f2fe, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.92, depthWrite: false}),
    pulseCount,
  );
  beamGroup.add(ionPulses);

  // 3) 2.45 GHz ECRIS Microwave wave rings traveling down WR340 waveguide + swirling cyclotron plasma!
  const mwCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.40, AXIS_Y + 0.24, -1.65),
    new THREE.Vector3(-1.40, AXIS_Y + 0.05, -1.62),
    new THREE.Vector3(-1.40, AXIS_Y, -1.48),
    new THREE.Vector3(-1.40, AXIS_Y, -1.32),
  ]);
  const mwPulses = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.042, 0.008, 8, 18),
    new THREE.MeshBasicMaterial({color: 0xe879f9, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.85, depthWrite: false}),
    5,
  );
  ambientMotionGroup.add(mwPulses);

  const ecrisSwirlGroup = new THREE.Group();
  ecrisSwirlGroup.position.set(-1.40, AXIS_Y, -1.32);
  const ecrisCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 18, 18),
    new THREE.MeshBasicMaterial({color: 0xf43f8e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false}),
  );
  const ecrisOrbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.010, 8, 24),
    new THREE.MeshBasicMaterial({color: 0xf9a8d4, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false}),
  );
  ecrisOrbitRing.rotation.y = Math.PI / 2;
  ecrisSwirlGroup.add(ecrisCore, ecrisOrbitRing);
  beamGroup.add(ecrisSwirlGroup);

  // 4) NEC 4-stage electrostatic acceleration ripple rings (300 -> 0 kV)
  const necRipples: THREE.Mesh[] = [];
  const stageColors = [0xf97316, 0xf59e0b, 0xfacc15, 0x38bdf8, 0x2563eb];
  for (let s = 0; s < 5; s++) {
    const sx = 1.28 + (1.30 * s) / 4;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.010, 10, 32),
      new THREE.MeshBasicMaterial({color: stageColors[s], transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false}),
    );
    halo.rotation.y = Math.PI / 2;
    halo.position.set(sx, AXIS_Y, 0);
    necRipples.push(halo);
    potentialGroup.add(halo);
  }

  // 5) HV Power Flow: energy pulses rising through Cockcroft-Walton HVPS & flowing through 4-in conduit to deck
  const hvPowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.55, 0.65, 1.85),
    new THREE.Vector3(-3.55, 2.74, 1.85),
    new THREE.Vector3(-3.75, 2.15, 0.65),
    new THREE.Vector3(-3.05, 1.95, 0.77),
    new THREE.Vector3(-2.45, DECK_Y + 0.52, 0.82),
    new THREE.Vector3(-1.90, DECK_Y + 0.52, 0.82),
  ]);
  const hvPowerPulses = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.040, 10, 10),
    new THREE.MeshBasicMaterial({color: 0xfb923c, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.88, depthWrite: false}),
    10,
  );
  ambientMotionGroup.add(hvPowerPulses);

  // 6) Optical-fiber bidirectional telemetry packets across 300 kV -> 0 V bridge (always subtly alive!)
  const fiberCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.71, DECK_Y + 1.71, 0.96),
    new THREE.Vector3(1.45, DECK_Y + 1.95, 1.16),
    new THREE.Vector3(2.30, DECK_Y + 1.95, 1.38),
    new THREE.Vector3(2.85, 1.91, 1.48),
  ]);
  const fiberPulses = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    new THREE.MeshBasicMaterial({color: 0xfde047, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.92, depthWrite: false}),
    8,
  );
  ambientMotionGroup.add(fiberPulses);

  // 7) 4x 700 L/s TMP spinning rotor rings + vacuum evacuation pulses
  const tmpPositions: readonly [number, number, number][] = [
    [-1.655, AXIS_Y - 0.12, -0.62],
    [-0.42, AXIS_Y - 0.22, 0.0],
    [3.12, AXIS_Y - 0.22, 0.0],
    [6.10, AXIS_Y - 0.18, 0.0],
  ];
  const tmpRotors: THREE.Group[] = [];
  const vacDots: THREE.Mesh[] = [];
  for (const [vx, vy, vz] of tmpPositions) {
    const rotor = new THREE.Group();
    rotor.position.set(vx, vy - 0.36, vz);
    const rRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.011, 8, 24),
      new THREE.MeshBasicMaterial({color: 0x2dd4bf, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false}),
    );
    rRing.rotation.x = Math.PI / 2;
    rotor.add(rRing);
    for (let b = 0; b < 3; b++) {
      const a = (Math.PI * 2 * b) / 3;
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.016, 0.07),
        new THREE.MeshBasicMaterial({color: 0x5eead4, transparent: true, opacity: 0.85}),
      );
      fin.position.set(Math.sin(a) * 0.11, 0, Math.cos(a) * 0.11);
      fin.rotation.y = a;
      rotor.add(fin);
    }
    tmpRotors.push(rotor);
    ambientMotionGroup.add(rotor);

    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 10, 10),
      new THREE.MeshBasicMaterial({color: 0x5eead4, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false}),
    );
    dot.position.set(vx, vy, vz);
    dot.userData.base = new THREE.Vector3(vx, vy, vz);
    vacDots.push(dot);
    vacuumGroup.add(dot);
  }
  vacuumGroup.add(makeGlowTube(fiberCurve.getPoints(20), 0.024, 0xfbbf24, 0.82).mesh);

  // 8) Target 14.1 MeV neutron burst + 150 deg Associated Alpha particles + visual ring accent
  const targetGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 20, 20),
    new THREE.MeshBasicMaterial({color: 0x7dd3fc, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false}),
  );
  targetGlow.position.set(6.20, AXIS_Y, 0);
  beamGroup.add(targetGlow);

  const nMat = new THREE.LineBasicMaterial({color: 0x93c5fd, transparent: true, opacity: 0.75});
  const neutronDirs: THREE.Vector3[] = [];
  for (let i = 0; i < 18; i++) {
    const phi = Math.acos(1 - 2 * ((i + 0.5) / 18));
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const d = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
    neutronDirs.push(d);
    beamGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(6.21, AXIS_Y, 0),
        new THREE.Vector3(6.21 + d.x * 0.90, AXIS_Y + d.y * 0.90, d.z * 0.90),
      ]),
      nMat,
    ));
  }
  const neutronPulses = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.020, 6, 6),
    new THREE.MeshBasicMaterial({color: 0xbae6fd, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false}),
    neutronDirs.length,
  );
  beamGroup.add(neutronPulses);

  const aadEnd = new THREE.Vector3(6.22 - Math.cos(Math.PI / 6) * 2.0, AXIS_Y, -Math.sin(Math.PI / 6) * 2.0);
  const {mesh: aadRay, curve: aadCurve} = makeGlowTube([new THREE.Vector3(6.21, AXIS_Y, 0), aadEnd], 0.012, 0xfbbf24, 0.85);
  beamGroup.add(aadRay);
  const alphaDots = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    new THREE.MeshBasicMaterial({color: 0xfef08a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.95, depthWrite: false}),
    3,
  );
  beamGroup.add(alphaDots);

  // HV Potential cage & 150 kV mid-plane
  const deckCageGlow = new THREE.Mesh(
    new THREE.BoxGeometry(3.86, 2.74, 3.68),
    new THREE.MeshBasicMaterial({color: 0xf97316, transparent: true, opacity: 0.06, wireframe: true}),
  );
  deckCageGlow.position.set(-0.65, DECK_Y + 1.38, -0.2);
  potentialGroup.add(deckCageGlow);

  const midPlaneGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.9, 3.7),
    new THREE.MeshBasicMaterial({color: 0xfacc15, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false}),
  );
  midPlaneGlow.rotation.x = -Math.PI / 2;
  midPlaneGlow.position.set(-0.65, 0.605, -0.2);
  potentialGroup.add(midPlaneGlow);

  // =========================================================================
  // 3D CALLOUT PINS & MULTI-MODEL CACHE (IPR 2025 + 6 SOTA ARCHITECTURES)
  // =========================================================================
  const pinButtons: {id: string; el: HTMLButtonElement; world: THREE.Vector3}[] = [];

  const rebuildPins = (modelId: StageModelId) => {
    pinLayer.replaceChildren();
    pinButtons.length = 0;
    const specs = modelId === 'ipr'
      ? CALLOUT_PINS.map(p => ({id: p.id, num: p.num, label: p.label, pos: p.pos}))
      : (SOTA_BY_ID.get(modelId)?.components ?? []).map(c => ({id: c.id, num: c.num, label: c.name, pos: c.pinPos}));
    for (const pin of specs) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'bf-pin';
      btn.dataset.component = pin.id;
      btn.innerHTML = `<span class="bf-pin-num">${pin.num}</span><span class="bf-pin-label">${pin.label}</span>`;
      btn.addEventListener('click', ev => {
        ev.stopPropagation();
        callbacks.onSelect?.(pin.id);
      });
      pinLayer.append(btn);
      pinButtons.push({id: pin.id, el: btn, world: new THREE.Vector3(...pin.pos)});
    }
  };
  rebuildPins('ipr');

  interface ModelBundle {
    readonly root: THREE.Object3D;
    readonly bounds: THREE.Box3;
    readonly records: MeshRecord[];
    readonly targetRotors: THREE.Mesh[];
    readonly fanRotors: THREE.Mesh[];
    readonly rootsRotors: THREE.Mesh[];
    readonly halbachTrims: THREE.Mesh[];
    readonly slitActuators: {mesh: THREE.Mesh; baseY: number}[];
    readonly fxRig: SotaFxRig | null;
  }

  const gltfLoader = new GLTFLoader();
  const modelCache = new Map<StageModelId, ModelBundle>();
  const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 100);
  let activeModelId: StageModelId = 'ipr';
  let activeBundle: ModelBundle | null = null;
  let loadRequestToken = 0;
  let hoveredId: string | null = null;
  let panMode = false;
  let disposed = false;
  let renderDirty = true;
  let pinsDirty = true;
  let lastExplode = -1;

  const markDirty = (shadows = false) => {
    renderDirty = true;
    if (shadows) renderer.shadowMap.needsUpdate = true;
  };

  const refreshWorldBoxes = (bundle: ModelBundle) => {
    bundle.root.updateMatrixWorld(true);
    for (const rec of bundle.records) {
      rec.worldBox.setFromObject(rec.mesh);
    }
  };

  const updateClipPlane = () => {
    if (!activeBundle) return;
    const active = state.clipAxis !== 'none';
    const b = activeBundle.bounds;
    if (state.clipAxis === 'x') {
      const x = THREE.MathUtils.lerp(b.min.x - 0.1, b.max.x + 0.1, state.clipValue);
      clipPlane.set(new THREE.Vector3(-1, 0, 0), x);
    } else if (state.clipAxis === 'y') {
      const y = THREE.MathUtils.lerp(b.min.y - 0.1, b.max.y + 0.1, state.clipValue);
      clipPlane.set(new THREE.Vector3(0, -1, 0), y);
    } else if (state.clipAxis === 'z') {
      const z = THREE.MathUtils.lerp(b.min.z - 0.1, b.max.z + 0.1, state.clipValue);
      clipPlane.set(new THREE.Vector3(0, 0, -1), z);
    }
    for (const rec of activeBundle.records) {
      const mat = rec.mesh.material as THREE.MeshStandardMaterial;
      const hadClip = (mat.clippingPlanes?.length ?? 0) > 0;
      const nextSide = active ? THREE.DoubleSide : THREE.FrontSide;
      mat.clippingPlanes = active ? [clipPlane] : [];
      mat.clipShadows = active;
      if (hadClip !== active || mat.side !== nextSide) {
        mat.side = nextSide;
        mat.needsUpdate = true;
      }
    }
    markDirty(true);
  };

  const applyVisualState = (layoutChanged = false) => {
    const selected = state.selectedId;
    const isIpr = activeModelId === 'ipr';
    const isPotential = isIpr && state.lens === 'potential';
    const isVacuum = isIpr && state.lens === 'vacuum';
    const isBeam = isIpr && state.lens === 'beam';
    const explodeChanged = state.explodeAmount !== lastExplode;
    lastExplode = state.explodeAmount;

    alignGroup.visible = isIpr && state.lens === 'hardware';
    beamGroup.visible = isIpr && (isBeam || state.lens === 'hardware');
    molGroup.visible = isIpr && state.massSeparationEnabled;
    potentialGroup.visible = isPotential;
    vacuumGroup.visible = isVacuum;
    ambientMotionGroup.visible = isIpr;
    pinLayer.hidden = !state.showCallouts;

    for (const rec of activeBundle?.records ?? []) {
      const mat = rec.mesh.material as THREE.MeshStandardMaterial;
      const isSelected = selected !== null && rec.componentId === selected;
      const isHovered = hoveredId !== null && rec.componentId === hoveredId;
      const ghosted = state.isolateSelected && selected !== null && !isSelected;

      // Preserve actuator live offset while still honoring explode slider
      if (explodeChanged && rec.animRole !== 'actuator_lebt_slit' && rec.animRole !== 'actuator_tuner') {
        rec.mesh.position.copy(rec.basePosition).addScaledVector(rec.explodeOffset, state.explodeAmount);
      }

      let nextTransparent: boolean;
      let nextOpacity: number;
      if (isPotential) {
        const p = POTENTIAL_COLORS[rec.componentId] ?? {color: 0x475569, emissive: 0x1e293b, intensity: 0.1};
        mat.color.setHex(p.color);
        mat.emissive.setHex(isSelected ? 0xfbbf24 : p.emissive);
        mat.emissiveIntensity = isSelected ? 0.30 : isHovered ? p.intensity + 0.12 : p.intensity;
        const baseGlass = rec.baseMaterial.transparent && rec.baseMaterial.opacity < 0.9;
        nextTransparent = ghosted || baseGlass;
        nextOpacity = ghosted ? 0.10 : baseGlass ? rec.baseMaterial.opacity : 1.0;
      } else if (isVacuum) {
        const focusVac = rec.componentId === 'vacuum-system' || rec.componentId === 'control-system' || rec.componentId === 'mebt-bds' || rec.componentId === 'lebt-bds';
        mat.color.copy(rec.baseMaterial.color);
        if (rec.componentId === 'vacuum-system') {
          mat.emissive.setHex(0x14b8a6);
          mat.emissiveIntensity = isSelected ? 0.36 : 0.22;
        } else if (rec.componentId === 'control-system') {
          mat.emissive.setHex(0xd97706);
          mat.emissiveIntensity = isSelected ? 0.34 : 0.18;
        } else {
          mat.emissive.setHex(isSelected ? 0x0ea5e9 : 0x000000);
          mat.emissiveIntensity = isSelected ? 0.16 : 0;
        }
        nextTransparent = !focusVac || ghosted;
        nextOpacity = ghosted ? 0.10 : focusVac ? 1.0 : 0.24;
      } else {
        mat.color.copy(rec.baseMaterial.color);
        if (isSelected) {
          mat.emissive.setHex(0x0ea5e9);
          mat.emissiveIntensity = 0.14;
        } else if (isHovered) {
          mat.emissive.setHex(0x38bdf8);
          mat.emissiveIntensity = 0.09;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
        const baseGlass = rec.baseMaterial.transparent && rec.baseMaterial.opacity < 0.9;
        const beamXray = isBeam && (rec.componentId === 'ecris' || rec.componentId === 'bending-magnet' || rec.componentId === 'accel-column' || rec.componentId === 'tritium-target') && !isSelected;
        nextTransparent = ghosted || baseGlass || beamXray;
        nextOpacity = ghosted ? 0.10 : baseGlass ? rec.baseMaterial.opacity : beamXray ? 0.38 : 1.0;
      }

      // Only trigger material shader re-validation if transparency state actually flipped!
      if (mat.transparent !== nextTransparent) {
        mat.transparent = nextTransparent;
        mat.depthWrite = !nextTransparent;
        mat.needsUpdate = true;
      }
      mat.opacity = nextOpacity;
    }

    if (explodeChanged && activeBundle) refreshWorldBoxes(activeBundle);
    for (const p of pinButtons) {
      p.el.classList.toggle('is-active', p.id === selected);
    }
    pinsDirty = true;
    markDirty(layoutChanged || explodeChanged);
  };

  const activateBundle = (modelId: StageModelId, bundle: ModelBundle, moveCamera: boolean) => {
    for (const [id, b] of modelCache.entries()) {
      const show = id === modelId;
      b.root.visible = show;
      if (b.fxRig) b.fxRig.group.visible = show;
    }
    activeModelId = modelId;
    activeBundle = bundle;
    hoveredId = null;
    lastExplode = -1;
    rebuildPins(modelId);
    statusEl.hidden = true;
    updateClipPlane();
    applyVisualState(true);
    refreshWorldBoxes(bundle);
    if (moveCamera) {
      const pose = modelId === 'ipr' ? OVERVIEW_CAMERA : (SOTA_BY_ID.get(modelId)?.overviewCamera ?? OVERVIEW_CAMERA);
      flyTo(pose, 680);
    }
    markDirty(true);
  };

  const loadModel = (modelId: StageModelId, moveCamera: boolean) => {
    const cached = modelCache.get(modelId);
    if (cached) {
      activateBundle(modelId, cached, moveCamera);
      return;
    }
    const token = ++loadRequestToken;
    const url = modelId === 'ipr' ? modelUrl : (SOTA_BY_ID.get(modelId)?.modelUrl ?? modelUrl);
    statusEl.textContent = modelId === 'ipr'
      ? 'Loading 3D CAD assembly…'
      : `Loading ${SOTA_BY_ID.get(modelId)?.shortName ?? 'SOTA'} 3D CAD…`;
    statusEl.hidden = false;

    gltfLoader.load(
      url,
      gltf => {
        if (disposed) return;
        const rootObj = gltf.scene;
        const bounds = new THREE.Box3().setFromObject(rootObj);
        const center = bounds.getCenter(new THREE.Vector3());
        const records: MeshRecord[] = [];
        const targetRotors: THREE.Mesh[] = [];
        const fanRotors: THREE.Mesh[] = [];
        const rootsRotors: THREE.Mesh[] = [];
        const halbachTrims: THREE.Mesh[] = [];
        const slitActuators: {mesh: THREE.Mesh; baseY: number}[] = [];

        rootObj.traverse(node => {
          if (!(node as THREE.Mesh).isMesh) return;
          const mesh = node as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const compId = String(mesh.userData?.componentId ?? 'beamline-hardware');
          const animRole = String(mesh.userData?.animRole ?? '');
          const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          const cloned = (origMat as THREE.MeshStandardMaterial).clone();
          if (brushedTex && cloned.metalness >= 0.45) {
            cloned.roughnessMap = brushedTex;
            cloned.bumpMap = brushedTex;
            cloned.bumpScale = 0.002;
          }
          mesh.material = cloned;

          const basePosition = mesh.position.clone();
          const dir = basePosition.clone().sub(center);
          const explodeOffset = new THREE.Vector3(dir.x * 0.28, Math.max(0.15, dir.y * 0.45), dir.z * 0.55);
          records.push({
            mesh,
            componentId: compId,
            animRole,
            basePosition,
            explodeOffset,
            baseMaterial: origMat as THREE.MeshStandardMaterial,
            worldBox: new THREE.Box3(),
          });

          if (animRole === 'rotor_target') targetRotors.push(mesh);
          else if (animRole === 'rotor_chiller_fan' || animRole === 'rotor_fan' || animRole === 'rotor_cryo') fanRotors.push(mesh);
          else if (animRole === 'rotor_roots') rootsRotors.push(mesh);
          else if (animRole === 'rotor_halbach_trim') halbachTrims.push(mesh);
          else if (animRole === 'actuator_lebt_slit' || animRole === 'actuator_tuner') slitActuators.push({mesh, baseY: basePosition.y});
        });

        const fxRig = modelId === 'ipr' ? null : createSotaFxRig(modelId);
        scene.add(rootObj);
        if (fxRig) scene.add(fxRig.group);

        const bundle: ModelBundle = {
          root: rootObj,
          bounds,
          records,
          targetRotors,
          fanRotors,
          rootsRotors,
          halbachTrims,
          slitActuators,
          fxRig,
        };
        modelCache.set(modelId, bundle);

        if (token === loadRequestToken) {
          activateBundle(modelId, bundle, moveCamera);
          callbacks.onLoaded?.();
        } else {
          rootObj.visible = false;
          if (fxRig) fxRig.group.visible = false;
        }
      },
      undefined,
      err => {
        if (disposed || token !== loadRequestToken) return;
        statusEl.textContent = '3D model failed to load.';
        callbacks.onError?.(err);
      },
    );
  };
  loadModel('ipr', false);

  // =========================================================================
  // SMOOTH CAMERA FLIGHT, SPACE+DRAG PAN, & RAYCAST PICKING
  // =========================================================================
  let flight: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    startTime: number;
    durationMs: number;
  } | null = null;

  const flyTo = (pose: CameraTarget, durationMs = 740) => {
    flight = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...pose.position),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(...pose.target),
      startTime: performance.now(),
      durationMs,
    };
    renderDirty = true;
    pinsDirty = true;
  };

  controls.addEventListener('start', () => {
    flight = null;
    renderDirty = true;
  });
  controls.addEventListener('change', () => {
    renderDirty = true;
    pinsDirty = true;
  });

  const setPanMode = (enabled: boolean) => {
    if (panMode === enabled) return;
    panMode = enabled;
    controls.mouseButtons.LEFT = enabled ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    canvas.style.cursor = enabled ? 'move' : hoveredId ? 'pointer' : 'grab';
  };

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const candidateMeshes: THREE.Mesh[] = [];
  let downPos: {x: number; y: number} | null = null;
  let lastHoverCheckMs = 0;

  const pickAt = (clientX: number, clientY: number): string | null => {
    if (!activeBundle) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    // Pre-filter against per-mesh world bounding boxes so only 1–4 meshes ever run triangle intersection!
    candidateMeshes.length = 0;
    for (const rec of activeBundle.records) {
      if (raycaster.ray.intersectsBox(rec.worldBox)) candidateMeshes.push(rec.mesh);
    }
    if (candidateMeshes.length === 0) return null;

    const hits = raycaster.intersectObjects(candidateMeshes, false);
    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        if (typeof cur.userData?.componentId === 'string') return cur.userData.componentId;
        cur = cur.parent;
      }
    }
    return null;
  };

  const onPointerDown = (e: PointerEvent) => {
    downPos = {x: e.clientX, y: e.clientY};
  };
  const onPointerUp = (e: PointerEvent) => {
    if (!downPos) return;
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (dist > 6 || panMode) return;
    callbacks.onSelect?.(pickAt(e.clientX, e.clientY));
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.buttons !== 0 || panMode || flight) return;
    const now = performance.now();
    if (now - lastHoverCheckMs < 40) return; // Cap hover raycasting to 25 Hz
    lastHoverCheckMs = now;
    const hitId = pickAt(e.clientX, e.clientY);
    if (hitId !== hoveredId) {
      hoveredId = hitId;
      canvas.style.cursor = panMode ? 'move' : hitId ? 'pointer' : 'grab';
      applyVisualState(false);
      callbacks.onHover?.(hitId);
    }
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointermove', onPointerMove);

  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    pinsDirty = true;
    renderDirty = true;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  const onVisibilityChange = () => {
    if (!doc.hidden) {
      prevNow = performance.now();
      renderDirty = true;
    }
  };
  doc.addEventListener('visibilitychange', onVisibilityChange);

  const dummy = new THREE.Object3D();
  const proj = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 0, 1);
  const prevCamMatrix = new THREE.Matrix4();
  let rafId = 0;
  let simTime = 0;
  let prevNow = performance.now();

  const tick = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (doc.hidden) return; // Zero CPU/GPU work when tab is backgrounded!

    const dt = Math.min(0.05, Math.max(0, (now - prevNow) * 0.001));
    prevNow = now;

    if (flight) {
      const t = Math.min(1, (now - flight.startTime) / flight.durationMs);
      const ease = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(flight.startPos, flight.endPos, ease);
      controls.target.lerpVectors(flight.startTarget, flight.endTarget, ease);
      if (t >= 1) flight = null;
      renderDirty = true;
      pinsDirty = true;
    }

    const controlsMoved = controls.update();
    if (controlsMoved) {
      renderDirty = true;
      pinsDirty = true;
    }

    if (state.paused && !renderDirty && !flight) return;

    if (!state.paused) {
      simTime += dt;
      renderDirty = true;
    }

    camera.updateMatrixWorld();

    // 1) Real CAD mechanical animations for active model (IPR or SOTA)!
    if (!state.paused && activeBundle) {
      if (state.rotatingTarget) {
        for (const m of activeBundle.targetRotors) m.rotation.x += dt * 4.8;
      }
      for (const m of activeBundle.fanRotors) m.rotation.y += dt * 7.5;
      for (const m of activeBundle.rootsRotors) m.rotation.z += dt * 6.0;
      for (const m of activeBundle.halbachTrims) m.rotation.x = Math.sin(simTime * 1.1) * 0.35;
      const scanOffset = Math.sin(simTime * 1.4) * 0.045;
      for (const s of activeBundle.slitActuators) {
        s.mesh.position.y = s.baseY + scanOffset + state.explodeAmount * 0.45;
      }
      if (activeModelId === 'ipr') {
        for (const rotor of tmpRotors) rotor.rotation.y += dt * 11.0;
      } else if (activeBundle.fxRig) {
        activeBundle.fxRig.update(simTime, dt);
      }
    }

    // 2) IPR Baseline Physics Animations (only upload InstancedMesh buffers when running!)
    if (!state.paused && activeModelId === 'ipr') {
      for (let i = 0; i < 10; i++) {
        const u = (simTime * 0.34 + i / 10) % 1;
        hvPowerCurve.getPointAt(u, dummy.position);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(state.lens === 'potential' ? 1.25 : 0.72);
        dummy.updateMatrix();
        hvPowerPulses.setMatrixAt(i, dummy.matrix);
      }
      hvPowerPulses.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < 8; i++) {
        const forward = i % 2 === 0;
        const raw = (simTime * 0.55 + i / 8) % 1;
        const u = forward ? raw : 1 - raw;
        fiberCurve.getPointAt(u, dummy.position);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(state.lens === 'potential' || state.lens === 'vacuum' ? 1.2 : 0.8);
        dummy.updateMatrix();
        fiberPulses.setMatrixAt(i, dummy.matrix);
      }
      fiberPulses.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < 5; i++) {
        const u = (simTime * 0.95 + i / 5) % 1;
        mwCurve.getPointAt(u, dummy.position);
        mwCurve.getTangentAt(u, tangent);
        dummy.quaternion.setFromUnitVectors(upAxis, tangent);
        dummy.scale.setScalar(0.85 + 0.25 * Math.sin(u * Math.PI));
        dummy.updateMatrix();
        mwPulses.setMatrixAt(i, dummy.matrix);
      }
      mwPulses.instanceMatrix.needsUpdate = true;

      const beamSpeed = 0.20 + (state.accelKV / 300) * 0.32;
      const pulseScale = 0.72 + Math.min(1.5, state.beamCurrentMA / 10) * 0.50;
      if (beamGroup.visible) {
        ecrisSwirlGroup.rotation.z = simTime * 6.0;
        ecrisCore.scale.setScalar(0.92 + 0.10 * Math.sin(simTime * 11));

        for (let i = 0; i < pulseCount; i++) {
          const rawU = (simTime * beamSpeed + i / pulseCount) % 1;
          const u = rawU < 0.42 ? rawU : Math.min(1, 0.42 + Math.pow((rawU - 0.42) / 0.58, 0.72) * 0.58);
          dPlusCurve.getPointAt(u, dummy.position);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(u > 0.44 ? pulseScale * 1.65 : pulseScale * 0.9, pulseScale * 0.85, pulseScale * 0.85);
          dummy.updateMatrix();
          ionPulses.setMatrixAt(i, dummy.matrix);
        }
        ionPulses.instanceMatrix.needsUpdate = true;

        if (molGroup.visible) {
          for (let i = 0; i < 6; i++) {
            const u = (simTime * 0.48 + i / 6) % 1;
            d2Arc.curve.getPointAt(u, dummy.position);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(0.95);
            dummy.updateMatrix();
            molPulsesD2.setMatrixAt(i, dummy.matrix);

            const u3 = (simTime * 0.40 + i / 6) % 1;
            d3Arc.curve.getPointAt(u3, dummy.position);
            dummy.updateMatrix();
            molPulsesD3.setMatrixAt(i, dummy.matrix);
          }
          molPulsesD2.instanceMatrix.needsUpdate = true;
          molPulsesD3.instanceMatrix.needsUpdate = true;
        }

        for (let i = 0; i < neutronDirs.length; i++) {
          const d = neutronDirs[i];
          const r = 0.08 + ((simTime * 1.4 + i * 0.19) % 1) * 0.88;
          dummy.position.set(6.21 + d.x * r, AXIS_Y + d.y * r, d.z * r);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1.0 - r * 0.45);
          dummy.updateMatrix();
          neutronPulses.setMatrixAt(i, dummy.matrix);
        }
        neutronPulses.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 3; i++) {
          aadCurve.getPointAt((simTime * 0.72 + i / 3) % 1, dummy.position);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1.0);
          dummy.updateMatrix();
          alphaDots.setMatrixAt(i, dummy.matrix);
        }
        alphaDots.instanceMatrix.needsUpdate = true;

        targetGlow.scale.setScalar((0.88 + 0.14 * Math.sin(simTime * 8)) * (0.72 + state.beamCurrentMA / 16));
        nMat.opacity = 0.42 + 0.35 * (0.5 + 0.5 * Math.sin(simTime * 8));
      }

      if (potentialGroup.visible) {
        for (let s = 0; s < necRipples.length; s++) {
          const wave = 0.5 + 0.5 * Math.sin(simTime * 5.0 - s * 0.9);
          const halo = necRipples[s];
          halo.scale.setScalar(0.95 + wave * 0.12);
          (halo.material as THREE.MeshBasicMaterial).opacity = 0.35 + wave * 0.45;
        }
      }

      if (vacuumGroup.visible) {
        for (let i = 0; i < vacDots.length; i++) {
          const dot = vacDots[i];
          const base = dot.userData.base as THREE.Vector3;
          const u = (simTime * 0.9 + i * 0.25) % 1;
          dot.position.set(base.x, base.y - u * 0.65, base.z);
        }
      }
    }

    // Only touch DOM pin transforms when camera actually moved or pin list changed!
    if (state.showCallouts && (pinsDirty || !prevCamMatrix.equals(camera.matrixWorldInverse))) {
      prevCamMatrix.copy(camera.matrixWorldInverse);
      pinsDirty = false;
      const w = host.clientWidth;
      const h = host.clientHeight;
      for (const p of pinButtons) {
        proj.copy(p.world).project(camera);
        const behind = proj.z > 1 || proj.z < -1;
        p.el.hidden = behind;
        if (!behind) {
          const sx = (proj.x * 0.5 + 0.5) * w;
          const sy = (-proj.y * 0.5 + 0.5) * h;
          p.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        }
      }
    }

    renderer.render(scene, camera);
    renderDirty = false;
  };
  rafId = requestAnimationFrame(tick);

  return {
    setState(patch) {
      const clipChanged = patch.clipAxis !== undefined || patch.clipValue !== undefined;
      const layoutChanged = patch.explodeAmount !== undefined || patch.isolateSelected !== undefined;
      Object.assign(state, patch);
      if (clipChanged) updateClipPlane();
      applyVisualState(layoutChanged);
    },
    setModel(modelId) {
      if (modelId === activeModelId && activeBundle) return;
      loadModel(modelId, true);
    },
    setPanMode,
    flyTo,
    focusComponent(id) {
      if (activeModelId === 'ipr') {
        flyTo(COMPONENT_CAMERAS[id] ?? OVERVIEW_CAMERA);
      } else {
        const sota = SOTA_BY_ID.get(activeModelId);
        const comp = sota?.components.find(c => c.id === id);
        flyTo(comp?.camera ?? sota?.overviewCamera ?? OVERVIEW_CAMERA);
      }
    },
    resetCamera() {
      const pose = activeModelId === 'ipr'
        ? OVERVIEW_CAMERA
        : (SOTA_BY_ID.get(activeModelId)?.overviewCamera ?? OVERVIEW_CAMERA);
      flyTo(pose);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      doc.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      for (const bundle of modelCache.values()) {
        bundle.fxRig?.dispose();
      }
      controls.dispose();
      floorTex?.dispose();
      brushedTex?.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}

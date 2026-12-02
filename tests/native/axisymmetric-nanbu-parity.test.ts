import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AMU, E_CHARGE, gaussian, type Particle, type Vec } from '../../src/physics.js';
import { collideCoulombCell, sampleNanbuCosine } from '../../src/coulomb.js';
import {
  axisymmetricCollisionCells,
  collideAxisymmetricCell,
} from '../../src/axisymmetric-collisions.js';
import {
  canonicalMomentum,
  doublewellEnergy,
  quarticPotential,
} from '../../src/doublewell-orbits.js';
import {
  DEFAULT_DOUBLEWELL,
  simulateDoublewell,
  type DoublewellConfig,
} from '../../src/doublewell-dynamics.js';

interface AxisymNanbuExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  mass_axisym_alloc: (len: number) => number;
  mass_axisym_free: (ptr: number, len: number) => void;
  mass_nanbu_a_parameter: (s: number) => number;
  mass_nanbu_sample_cosine: (s: number, u: number) => number;
  mass_nanbu_pairs: (
    input: number,
    len: number,
    output: number,
    outLen: number,
    phase: number,
    scatteringMode: number,
  ) => number;
  mass_axisymmetric_partition: (
    state: number,
    len: number,
    control: number,
    controlLen: number,
    out: number,
    outLen: number,
    scratch: number,
    scratchLen: number,
  ) => number;
  mass_resident_collide_mode: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outputLen: number,
    phase: number,
    collisionMethod: number,
    scatteringMode: number,
  ) => number;
  mass_resident_prepare_mode: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outputLen: number,
    members: number,
    membersLen: number,
    collisionMethod: number,
    scatteringMode: number,
  ) => number;
  mass_resident_cell_mode: (
    state: number,
    len: number,
    work: number,
    workLen: number,
    output: number,
    outputLen: number,
    members: number,
    membersLen: number,
    magnetic: number,
    stats: number,
    collisionMethod: number,
    scatteringMode: number,
  ) => number;
  mass_axisymmetric_regime_cell: (
    state: number,
    len: number,
    indices: number,
    count: number,
    out: number,
    outLen: number,
  ) => number;
}

interface ResidentCoreExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  mass_particles_alloc: (len: number) => number;
  mass_particles_free: (ptr: number, len: number) => void;
  mass_random_fill: (state: number, len: number, out: number, outLen: number) => number;
  mass_resident_advance: (
    state: number,
    len: number,
    control: number,
    controlLen: number,
    flags: number,
    flagsLen: number,
  ) => number;
  mass_contact_advance: (
    input: number,
    inputLen: number,
    control: number,
    controlLen: number,
    out: number,
    outLen: number,
    scratch: number,
    scratchLen: number,
  ) => number;
  mass_resident_partition: (
    state: number,
    len: number,
    control: number,
    controlLen: number,
    out: number,
    outLen: number,
    scratch: number,
    scratchLen: number,
  ) => number;
  mass_resident_moments: (
    state: number,
    len: number,
    control: number,
    controlLen: number,
    out: number,
    outLen: number,
  ) => number;
}

const COLLISION_METHOD_FIXED = 0;
const COLLISION_METHOD_AXISYMMETRIC = 2;
const SCATTERING_MODE_TA = 0;
const SCATTERING_MODE_NANBU = 1;

let cachedAxisymBytes: Uint8Array | undefined;
let cachedCoreBytes: Uint8Array | undefined;

async function loadAxisymNanbuBytes(): Promise<Uint8Array> {
  if (cachedAxisymBytes) return cachedAxisymBytes;
  const browserWasm = fileURLToPath(
    new URL('../../scientific/rust-particles/browser/mass_particles.wasm', import.meta.url),
  );
  if (existsSync(browserWasm)) {
    const bytes = new Uint8Array(readFileSync(browserWasm));
    const { instance } = await WebAssembly.instantiate(bytes as Uint8Array<ArrayBuffer>, {});
    if (typeof instance.exports.mass_axisymmetric_partition === 'function') {
      cachedAxisymBytes = bytes;
      return cachedAxisymBytes;
    }
  }
  const srcPath = fileURLToPath(
    new URL('../../scientific/rust-particles/src/axisymmetric_nanbu.rs', import.meta.url),
  );
  const dir = mkdtempSync(join(tmpdir(), 'axisym-nanbu-wasm-'));
  const outWasm = join(dir, 'axisymmetric_nanbu.wasm');
  try {
    const cargoBin = join(homedir(), '.cargo', 'bin');
    const env = { ...process.env, PATH: `${cargoBin}:${process.env.PATH ?? ''}` };
    const build = spawnSync(
      'rustc',
      [
        '+1.100.1',
        '--edition',
        '2024',
        '--target',
        'wasm32-unknown-unknown',
        '--crate-type',
        'cdylib',
        '-C',
        'opt-level=3',
        srcPath,
        '-o',
        outWasm,
      ],
      { env, encoding: 'utf8' },
    );
    if (build.status !== 0)
      throw new Error(`Failed to compile axisymmetric_nanbu.rs to WASM:\n${build.stderr}`);
    cachedAxisymBytes = new Uint8Array(readFileSync(outWasm));
    return cachedAxisymBytes;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function loadCoreResidentBytes(): Uint8Array {
  if (cachedCoreBytes) return cachedCoreBytes;
  const browserWasm = fileURLToPath(
    new URL('../../scientific/rust-particles/browser/mass_particles.wasm', import.meta.url),
  );
  cachedCoreBytes = new Uint8Array(readFileSync(browserWasm));
  return cachedCoreBytes;
}

async function instantiateAxisym(): Promise<AxisymNanbuExports> {
  const bytes = await loadAxisymNanbuBytes();
  const { instance } = await WebAssembly.instantiate(bytes as Uint8Array<ArrayBuffer>, {});
  return instance.exports as AxisymNanbuExports;
}

async function instantiateCore(): Promise<ResidentCoreExports> {
  const bytes = loadCoreResidentBytes();
  const { instance } = await WebAssembly.instantiate(bytes as Uint8Array<ArrayBuffer>, {});
  return instance.exports as ResidentCoreExports;
}

function near(a: number, b: number, rel = 1e-10, abs = 1e-12, label = 'value') {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    assert.ok(Object.is(a, b), `${label}: ${a} vs ${b}`);
    return;
  }
  assert.ok(
    Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b)) + abs,
    `${label}: ${a} vs ${b} (diff=${Math.abs(a - b)})`,
  );
}

function lcgStream(seed: number) {
  let state = seed >>> 0,
    draws = 0;
  return {
    random() {
      draws++;
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    },
    get draws() {
      return draws;
    },
  };
}

function equilibriumSampler(c: DoublewellConfig, massU: number, chargeState: number) {
  const bins = 4096;
  const logWeight = Array.from({ length: bins + 1 }, (_, i) => {
    const r2 = (c.radius ** 2 * i) / bins;
    return (
      (-chargeState * quarticPotential([Math.sqrt(r2), 0, 0], c) +
        ((massU * AMU * c.rotationRadS ** 2 +
          chargeState * E_CHARGE * c.rotationRadS * c.magneticT) *
          r2) /
          (2 * E_CHARGE)) /
      c.ionTemperatureEV
    );
  });
  const quadratic = (chargeState * c.voltage) / c.ionTemperatureEV;
  const linear =
    (chargeState * c.voltage * c.quadraticShape) / c.ionTemperatureEV +
    ((massU * AMU * c.rotationRadS ** 2 + chargeState * E_CHARGE * c.rotationRadS * c.magneticT) *
      c.radius ** 2) /
      (2 * E_CHARGE * c.ionTemperatureEV);
  const mode =
    quadratic > 0 ? Math.max(0, Math.min(1, linear / (2 * quadratic))) : linear > 0 ? 1 : 0;
  const max = -quadratic * mode ** 2 + linear * mode;
  const weights = logWeight.map((x) => Math.exp(x - max)),
    cdf = [0];
  for (let i = 1; i <= bins; i++) cdf.push(cdf[i - 1] + (weights[i - 1] + weights[i]) / 2);
  return (random: number) => {
    if (random === 0) return 0;
    const target = random * cdf[bins];
    let low = 0,
      high = bins;
    while (high - low > 1) {
      const mid = (low + high) >>> 1;
      if (cdf[mid] < target) low = mid;
      else high = mid;
    }
    const area = target - cdf[low],
      w = weights[low],
      slope = weights[high] - w;
    const fraction =
      slope === 0 ? area / w : (2 * area) / (w + Math.sqrt(Math.max(0, w * w + 2 * slope * area)));
    return c.radius * Math.sqrt((low + fraction) / bins);
  };
}

/**
 * Full Strang-split double-well simulation driven by Rust/WASM:
 * - Philox RNG, Boris orbit advance, exact wall contact, moments, and fixed Cartesian partition from `mass_particles.wasm`
 * - Axisymmetric partition, cylindrical-frame collision/diagnostics, Nanbu scattering, and cylindrical regime sampling from `axisymmetric_nanbu.rs` WASM
 */
async function simulateDoublewellWasm(c: DoublewellConfig) {
  const core = await instantiateCore();
  const ax = await instantiateAxisym();
  const n = 2 * c.particlesPerSpecies;
  const collisionMethod =
    c.collisionMethod === 'axisymmetric' ? COLLISION_METHOD_AXISYMMETRIC : COLLISION_METHOD_FIXED;
  const scatteringMode =
    (c.collisionScattering ?? 'takizuka-abe') === 'nanbu'
      ? SCATTERING_MODE_NANBU
      : SCATTERING_MODE_TA;
  const drawsPerPair = scatteringMode === SCATTERING_MODE_NANBU ? 2 : 3;

  // Core buffers
  const coreState = core.mass_particles_alloc(9 * n);
  const coreControl = core.mass_particles_alloc(7);
  const coreFlags = core.mass_particles_alloc(n + 3);
  const corePartition = core.mass_particles_alloc(1 + 5 * n);
  const coreScratch = core.mass_particles_alloc(5 * n + 4);
  const coreStats = core.mass_particles_alloc(13);
  const contactIn = core.mass_particles_alloc(8);
  const contactOut = core.mass_particles_alloc(8);
  const contactCtrl = core.mass_particles_alloc(7);
  const contactScratch = core.mass_particles_alloc(20480);
  const randState = core.mass_particles_alloc(14);
  const randOut = core.mass_particles_alloc(512);

  // Axisymmetric/Nanbu buffers
  const axState = ax.mass_axisym_alloc(9 * n);
  const axControl = ax.mass_axisym_alloc(9);
  const axPartition = ax.mass_axisym_alloc(1 + 5 * n);
  const axScratch = ax.mass_axisym_alloc(5 * n + 4);
  const axWork = ax.mass_axisym_alloc(3 + 5 * Math.floor(n / 2));
  const axOutput = ax.mass_axisym_alloc(7 * Math.floor(n / 2));
  const axMembers = ax.mass_axisym_alloc(3 * n);
  const axStats = ax.mass_axisym_alloc(13);
  const axRegime = ax.mass_axisym_alloc(17);

  const coreView = (ptr: number, len: number) => new Float64Array(core.memory.buffer, ptr, len);
  const axView = (ptr: number, len: number) => new Float64Array(ax.memory.buffer, ptr, len);

  try {
    const makePhilox = (tag: number) => {
      const st = randState + 8 * 7 * tag,
        out = randOut + 8 * 256 * tag;
      coreView(st, 7).set([c.seed, tag, 0, 0, 0, 0, 0]);
      let idx = 0,
        avail = 0;
      const outView = coreView(out, 256);
      return () => {
        if (idx === avail) {
          avail = core.mass_random_fill(st, 7, out, 256);
          idx = 0;
          if (avail <= 0) throw new Error('Philox fill failed.');
        }
        return outView[idx++];
      };
    };
    const random = makePhilox(0);
    const collisionRandom = makePhilox(1);

    const pulseVolume = Math.PI * c.sourceRadius ** 2 * c.length * c.pulseLengthFraction;
    const columnVolume = Math.PI * c.radius ** 2 * c.length;
    const weight =
      (c.densityM3 * (c.initialState === 'equilibrium' ? columnVolume : pulseVolume)) / n;
    const samplers =
      c.initialState === 'equilibrium'
        ? c.species.map((s) => equilibriumSampler(c, s.massU, s.chargeState))
        : null;

    const stateData = coreView(coreState, 9 * n);
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const s = c.species[sIdx];
      const radial = samplers?.[sIdx];
      const omega =
        c.rotationMode === 'common'
          ? c.rotationRadS
          : (-s.chargeState * E_CHARGE * c.magneticT) / (2 * s.massU * AMU);
      const sigma = Math.sqrt((E_CHARGE * c.ionTemperatureEV) / (s.massU * AMU));
      const vBeam = Math.sqrt((2 * E_CHARGE * c.beamEV) / (s.massU * AMU));
      for (let k = 0; k < c.particlesPerSpecies; k++) {
        const i = sIdx * c.particlesPerSpecies + k;
        const radius = radial ? radial(random()) : c.sourceRadius * Math.sqrt(random());
        const angle = 2 * Math.PI * random();
        const x = radius * Math.cos(angle),
          y = radius * Math.sin(angle);
        const z =
          c.length * random() * (c.initialState === 'equilibrium' ? 1 : c.pulseLengthFraction);
        const vx = sigma * gaussian(random) - omega * y;
        const vy = sigma * gaussian(random) + omega * x;
        const vz = sigma * gaussian(random) + vBeam;
        stateData.set([s.massU, s.chargeState, x, y, z, vx, vy, vz, 1], 9 * i);
      }
    }

    const species = c.species.map((s) => ({
      injected: c.particlesPerSpecies,
      active: c.particlesPerSpecies,
      wall: 0,
      end: 0,
      source: 0,
      massU: s.massU,
      chargeState: s.chargeState,
    }));

    const momentsNow = () => {
      coreView(coreControl, 7).set([
        c.radius,
        c.voltage,
        c.quadraticShape,
        c.magneticT,
        c.particlesPerSpecies,
        0,
        0,
      ]);
      assert.equal(core.mass_resident_moments(coreState, 9 * n, coreControl, 7, coreStats, 13), 0);
      const d = coreView(coreStats, 13);
      return {
        energyJ: d[0],
        canonicalMomentum: d[1],
        species: [0, 1].map((i) => {
          const o = 2 + 5 * i;
          return {
            active: d[o],
            meanRadius: d[o] ? d[o + 1] : null,
            temperatureEV: d[o] ? d[o + 2] : null,
            rotationRadS: d[o] ? d[o + 3] : null,
            meanCanonicalMomentum: d[o] ? d[o + 4] : null,
          };
        }),
      };
    };

    const initialMoments = momentsNow();
    let energyOut = 0,
      momentumOut = 0;
    let collisionTorque = 0,
      absoluteCellTorque = 0,
      absolutePairTorque = 0,
      pairTorqueSquares = 0;
    const collisions = {
      pairs: 0,
      maxVariance: 0,
      largeAnglePairs: 0,
      unpairedIonSteps: 0,
      activeIonSteps: 0,
      maxCellDensityM3: 0,
      maxCellOccupancy: 0,
      pairSeparationSquaredSumM2: 0,
      maxPairSeparationM: 0,
      pairRadialSeparationSquaredSumM2: 0,
      maxPairRadialSeparationM: 0,
    };

    const axialCells = c.collisionAxialCells ?? Math.ceil(c.length / (c.radius / c.cellsAcross));
    const sourceAligned = Boolean(c.collisionSourceAligned) && c.initialState === 'pulse';
    const axCtrlArr = [
      c.radius,
      c.length,
      weight,
      c.cellsAcross,
      axialCells,
      sourceAligned ? 1 : 0,
      sourceAligned ? c.sourceRadius : 0,
      sourceAligned ? 1 : 0,
      sourceAligned ? c.length * c.pulseLengthFraction : 0,
    ];
    axView(axControl, 9).set(axCtrlArr);

    const collideHalfStep = (dt: number) => {
      if (!c.collisions) return;
      // Sync resident state into axisymmetric/nanbu module (zero-copy once unified in mass_particles.wasm)
      const coreArr = coreView(coreState, 9 * n);
      const axArr = axView(axState, 9 * n);
      axArr.set(coreArr);

      let cellData: Float64Array;
      if (collisionMethod === COLLISION_METHOD_AXISYMMETRIC) {
        assert.equal(
          ax.mass_axisymmetric_partition(
            axState,
            9 * n,
            axControl,
            9,
            axPartition,
            1 + 5 * n,
            axScratch,
            5 * n + 4,
          ),
          0,
        );
        cellData = axView(axPartition, 1 + 5 * n);
      } else {
        coreView(coreControl, 7).set([
          c.radius,
          c.length,
          weight,
          0,
          c.cellsAcross,
          c.collisionTarget ?? 32,
          c.collisionMaxDepth ?? 15,
        ]);
        assert.equal(
          core.mass_resident_partition(
            coreState,
            9 * n,
            coreControl,
            7,
            corePartition,
            1 + 5 * n,
            coreScratch,
            5 * n + 4,
          ),
          0,
        );
        cellData = coreView(corePartition, 1 + 5 * n);
      }

      const cellCount = cellData[0];
      const memberAll = axView(axMembers, 3 * n);
      const statsArr = axView(axStats, 13);
      for (let ci = 0; ci < cellCount; ci++) {
        const offset = cellData[1 + 4 * ci],
          size = cellData[2 + 4 * ci],
          volume = cellData[3 + 4 * ci];
        const density = (size * weight) / volume;
        collisions.activeIonSteps += size;
        collisions.maxCellDensityM3 = Math.max(collisions.maxCellDensityM3, density);
        collisions.maxCellOccupancy = Math.max(collisions.maxCellOccupancy, size);
        if (size < 2 || density === 0 || dt === 0) {
          collisions.unpairedIonSteps += size % 2;
          continue;
        }
        const indices = cellData.subarray(1 + 4 * n + offset, 1 + 4 * n + offset + size);
        memberAll.set(indices, 0);
        for (let i = size - 1; i > 0; i--) memberAll[2 * size + i - 1] = collisionRandom();
        const pairCount = Math.floor(size / 2);
        const workArr = axView(axWork, 3 + 5 * pairCount);
        const outArr = axView(axOutput, 7 * pairCount);
        workArr[0] = density * (size % 2 ? 1 : (size - 1) / size);
        workArr[1] = c.coulombLog;
        workArr[2] = dt;
        assert.equal(
          ax.mass_resident_prepare_mode(
            axState,
            9 * n,
            axWork,
            workArr.length,
            axOutput,
            outArr.length,
            axMembers,
            3 * size,
            collisionMethod,
            scatteringMode,
          ),
          0,
        );
        for (let p = 0; p < pairCount; p++) {
          if (outArr[7 * p + 6] !== 0) {
            for (let j = 0; j < drawsPerPair; j++) workArr[3 + 5 * p + 2 + j] = collisionRandom();
          }
        }
        assert.equal(
          ax.mass_resident_cell_mode(
            axState,
            9 * n,
            axWork,
            workArr.length,
            axOutput,
            outArr.length,
            axMembers,
            size,
            c.magneticT,
            axStats,
            collisionMethod,
            scatteringMode,
          ),
          0,
        );
        collisions.pairs += statsArr[0];
        collisions.maxVariance = Math.max(collisions.maxVariance, statsArr[1]);
        collisions.largeAnglePairs += statsArr[3];
        collisions.unpairedIonSteps += statsArr[4];
        collisionTorque += statsArr[6];
        absoluteCellTorque += Math.abs(statsArr[6]);
        absolutePairTorque += statsArr[7];
        pairTorqueSquares += statsArr[8];
        collisions.pairSeparationSquaredSumM2 += statsArr[9];
        collisions.maxPairSeparationM = Math.max(collisions.maxPairSeparationM, statsArr[10]);
        collisions.pairRadialSeparationSquaredSumM2 += statsArr[11];
        collisions.maxPairRadialSeparationM = Math.max(
          collisions.maxPairRadialSeparationM,
          statsArr[12],
        );
      }
      coreArr.set(axArr);
    };

    // Sample initial axisymmetric cylindrical regime cell count/temperatures for verification
    const sampleAxisymRegime = () => {
      if (collisionMethod !== COLLISION_METHOD_AXISYMMETRIC) return null;
      const coreArr = coreView(coreState, 9 * n);
      axView(axState, 9 * n).set(coreArr);
      assert.equal(
        ax.mass_axisymmetric_partition(
          axState,
          9 * n,
          axControl,
          9,
          axPartition,
          1 + 5 * n,
          axScratch,
          5 * n + 4,
        ),
        0,
      );
      const cellData = axView(axPartition, 1 + 5 * n);
      const cellCount = cellData[0];
      const out: number[][] = [];
      for (let ci = 0; ci < cellCount; ci++) {
        const offset = cellData[1 + 4 * ci],
          size = cellData[2 + 4 * ci];
        const ptr = axPartition + 8 * (1 + 4 * n + offset);
        assert.equal(ax.mass_axisymmetric_regime_cell(axState, 9 * n, ptr, size, axRegime, 17), 0);
        out.push([...axView(axRegime, 17)]);
      }
      return out;
    };

    const initialRegimeSamples = sampleAxisymRegime();

    let time = 0;
    const periodic = c.boundary === 'closed';
    const contactInView = coreView(contactIn, 8);
    const contactOutView = coreView(contactOut, 8);
    const contactCtrlView = coreView(contactCtrl, 7);
    while (time < c.duration) {
      const dt = Math.min(c.dt, c.duration - time);
      collideHalfStep(dt / 2);

      coreView(coreControl, 7).set([
        dt,
        c.radius,
        c.length,
        c.magneticT,
        c.voltage,
        c.quadraticShape,
        Number(periodic),
      ]);
      assert.equal(
        core.mass_resident_advance(coreState, 9 * n, coreControl, 7, coreFlags, n + 3),
        0,
      );
      const flagsArr = coreView(coreFlags, n + 3);
      const candCount = flagsArr[n];
      const curState = coreView(coreState, 9 * n);
      for (let slot = 0; slot < candCount; slot++) {
        const idx = flagsArr[slot];
        const base = 9 * idx;
        if (curState[base + 8] === 0) continue;
        let remaining = dt,
          events = 0;
        const sIdx = idx < c.particlesPerSpecies ? 0 : 1;
        while (remaining > 0) {
          contactInView.set([
            curState[base],
            curState[base + 1],
            curState[base + 2],
            curState[base + 3],
            curState[base + 4],
            curState[base + 5],
            curState[base + 6],
            curState[base + 7],
          ]);
          contactCtrlView.set([
            remaining,
            c.radius,
            c.length,
            c.magneticT,
            c.voltage,
            c.quadraticShape,
            Number(periodic),
          ]);
          assert.equal(
            core.mass_contact_advance(
              contactIn,
              8,
              contactCtrl,
              7,
              contactOut,
              8,
              contactScratch,
              20480,
            ),
            0,
          );
          curState[base + 2] = contactOutView[0];
          curState[base + 3] = contactOutView[1];
          curState[base + 4] = contactOutView[2];
          curState[base + 5] = contactOutView[3];
          curState[base + 6] = contactOutView[4];
          curState[base + 7] = contactOutView[5];
          remaining -= contactOutView[6];
          const hit = contactOutView[7];
          if (!hit) break;
          const particle: Particle = {
            position: [curState[base + 2], curState[base + 3], curState[base + 4]] as Vec,
            velocity: [curState[base + 5], curState[base + 6], curState[base + 7]] as Vec,
          };
          if (!periodic) {
            const sp = species[sIdx];
            const dest = hit === 1 ? 'wall' : hit === 2 ? 'end' : 'source';
            sp[dest]++;
            sp.active--;
            energyOut += doublewellEnergy(particle, sp, c);
            momentumOut += canonicalMomentum(particle, sp, c);
            curState[base + 8] = 0;
            break;
          }
          const nx = curState[base + 2] / c.radius,
            ny = curState[base + 3] / c.radius;
          const dot = curState[base + 5] * nx + curState[base + 6] * ny;
          curState[base + 5] -= 2 * dot * nx;
          curState[base + 6] -= 2 * dot * ny;
          if (++events > 4) throw new Error('Repeated wall reflection.');
        }
        if (periodic) curState[base + 4] = ((curState[base + 4] % c.length) + c.length) % c.length;
      }

      collideHalfStep(dt / 2);
      time = Math.min(c.duration, time + dt);
    }

    const finalMoments = momentsNow();
    return {
      weight,
      species,
      collisions,
      initialMoments,
      finalMoments,
      energyOut,
      momentumOut,
      collisionTorque,
      absoluteCellTorque,
      absolutePairTorque,
      pairTorqueSquares,
      initialRegimeSamples,
    };
  } finally {
    for (const [ptr, len] of [
      [coreState, 9 * n],
      [coreControl, 7],
      [coreFlags, n + 3],
      [corePartition, 1 + 5 * n],
      [coreScratch, 5 * n + 4],
      [coreStats, 13],
      [contactIn, 8],
      [contactOut, 8],
      [contactCtrl, 7],
      [contactScratch, 20480],
      [randState, 14],
      [randOut, 512],
    ])
      core.mass_particles_free(ptr, len);
    for (const [ptr, len] of [
      [axState, 9 * n],
      [axControl, 9],
      [axPartition, 1 + 5 * n],
      [axScratch, 5 * n + 4],
      [axWork, 3 + 5 * Math.floor(n / 2)],
      [axOutput, 7 * Math.floor(n / 2)],
      [axMembers, 3 * n],
      [axStats, 13],
      [axRegime, 17],
    ])
      ax.mass_axisym_free(ptr, len);
  }
}

test('Nanbu A(s) and cos(chi) WASM match TypeScript across all regimes and tails', async () => {
  const ax = await instantiateAxisym();
  const sValues = [
    Number.MIN_VALUE,
    1e-300,
    1e-16,
    1e-9,
    1e-4,
    0.01,
    0.049999,
    0.05,
    0.050001,
    0.062,
    0.0635,
    0.1,
    0.5,
    1,
    2,
    3,
    6,
    Math.log(1e4),
    9.21034,
    Math.log(1e6),
    13.8155,
    20,
    100,
    710,
    744,
    745,
    1e308,
    Infinity,
  ];
  const uValues = [
    0,
    Number.MIN_VALUE,
    1e-12,
    0.01,
    0.25,
    0.5,
    0.9,
    0.99,
    1 - Number.EPSILON,
    1 - Number.EPSILON / 2,
  ];
  for (const s of sValues) {
    const a = ax.mass_nanbu_a_parameter(s);
    if (s === 0) assert.equal(a, Infinity);
    else if (Math.exp(-s) === 0) assert.equal(a, 0);
    else assert.ok(a > 0, `A(${s})=${a}`);
    for (const u of uValues) {
      const actual = ax.mass_nanbu_sample_cosine(s, u);
      const expected = sampleNanbuCosine(s, () => u);
      near(actual, expected, 1e-14, 1e-14, `nanbu cos(s=${s}, u=${u})`);
    }
  }
  assert.equal(ax.mass_nanbu_sample_cosine(0, 0.5), 1);
  assert.ok(Number.isNaN(ax.mass_nanbu_a_parameter(-1)));
  assert.ok(Number.isNaN(ax.mass_nanbu_sample_cosine(-1, 0.5)));
  assert.ok(Number.isNaN(ax.mass_nanbu_sample_cosine(1, 1)));
});

test('Axisymmetric WASM partition matches TypeScript cell order, indices, and volumes', async () => {
  const ax = await instantiateAxisym();
  const n = 160;
  const ions = Array.from({ length: n }, (_, i) => {
    const r = 0.195 * Math.sqrt((i + 0.5) / n),
      phi = i * 2.399963,
      z = (0.6 * (i % 17)) / 16;
    return {
      massU: i % 2 ? 84 : 40,
      chargeState: 1,
      position: [r * Math.cos(phi), r * Math.sin(phi), z] as Vec,
      velocity: [0, 0, 0] as Vec,
      active: i % 7 !== 0,
    };
  });
  const statePtr = ax.mass_axisym_alloc(9 * n);
  const ctrlPtr = ax.mass_axisym_alloc(9);
  const outPtr = ax.mass_axisym_alloc(1 + 5 * n);
  const scratchPtr = ax.mass_axisym_alloc(5 * n + 4);
  try {
    const stateView = new Float64Array(ax.memory.buffer, statePtr, 9 * n);
    ions.forEach((p, i) =>
      stateView.set(
        [p.massU, p.chargeState, ...p.position, ...p.velocity, Number(p.active)],
        9 * i,
      ),
    );
    for (const [radialCells, axialCells, rBreak, zBreak] of [
      [3, 9, undefined, undefined],
      [5, 12, 0.08, 0.15],
      [4, 6, 1e-16, 1e-16],
      [4, 6, 0.2 - 1e-16, 0.6 - 1e-16],
    ] as const) {
      const weight = 1e11;
      new Float64Array(ax.memory.buffer, ctrlPtr, 9).set([
        0.2,
        0.6,
        weight,
        radialCells,
        axialCells,
        rBreak !== undefined ? 1 : 0,
        rBreak ?? 0,
        zBreak !== undefined ? 1 : 0,
        zBreak ?? 0,
      ]);
      assert.equal(
        ax.mass_axisymmetric_partition(
          statePtr,
          9 * n,
          ctrlPtr,
          9,
          outPtr,
          1 + 5 * n,
          scratchPtr,
          5 * n + 4,
        ),
        0,
      );
      const out = new Float64Array(ax.memory.buffer, outPtr, 1 + 5 * n);
      const active = ions.filter((p) => p.active);
      const ref = axisymmetricCollisionCells(active, {
        radius: 0.2,
        length: 0.6,
        weight,
        radialCells,
        axialCells,
        ...(rBreak !== undefined ? { radiusBreakM: rBreak } : {}),
        ...(zBreak !== undefined ? { axialBreakM: zBreak } : {}),
      });
      assert.equal(out[0], ref.length);
      for (let ci = 0; ci < ref.length; ci++) {
        const offset = out[1 + 4 * ci],
          size = out[2 + 4 * ci],
          volume = out[3 + 4 * ci];
        const indices = [...out.subarray(1 + 4 * n + offset, 1 + 4 * n + offset + size)];
        assert.deepEqual(
          indices,
          ref[ci].ions.map((p) => ions.indexOf(p)),
        );
        near(volume, ref[ci].volumeM3, 1e-14, 1e-18, `cell ${ci} volume`);
        near((size * weight) / volume, ref[ci].densityM3, 1e-14, 1e-12, `cell ${ci} density`);
      }
    }
  } finally {
    ax.mass_axisym_free(statePtr, 9 * n);
    ax.mass_axisym_free(ctrlPtr, 9);
    ax.mass_axisym_free(outPtr, 1 + 5 * n);
    ax.mass_axisym_free(scratchPtr, 5 * n + 4);
  }
});

test('Cell collision WASM matches TypeScript velocities, diagnostics, and exact RNG draws', async () => {
  const ax = await instantiateAxisym();
  const modes: [number, number, 'fixed' | 'axisymmetric', 'takizuka-abe' | 'nanbu'][] = [
    [COLLISION_METHOD_AXISYMMETRIC, SCATTERING_MODE_TA, 'axisymmetric', 'takizuka-abe'],
    [COLLISION_METHOD_FIXED, SCATTERING_MODE_NANBU, 'fixed', 'nanbu'],
    [COLLISION_METHOD_AXISYMMETRIC, SCATTERING_MODE_NANBU, 'axisymmetric', 'nanbu'],
  ];
  for (const [cm, sm, tsMethod, tsScattering] of modes) {
    const drawsPerPair = sm === SCATTERING_MODE_NANBU ? 2 : 3;
    for (const n of [0, 1, 2, 3, 16, 65]) {
      const initial = Array.from({ length: n }, (_, i) => {
        const r = 0.03 + 0.002 * i,
          phi = 0.71 * i;
        return {
          massU: i % 2 ? 84 : 40,
          chargeState: i % 3 ? 1 : 2,
          position: [r * Math.cos(phi), r * Math.sin(phi), 0.1 + 0.003 * i] as Vec,
          velocity: i < 2 ? ([0, 0, 0] as Vec) : ([120 * i, -160 * i, 85 * i] as Vec),
          active: true,
        };
      });
      const a = structuredClone(initial),
        b = structuredClone(initial);
      const ra = lcgStream(1337 + n),
        rb = lcgStream(1337 + n);
      const expectedStats = Array(13).fill(0);
      const beforeP = a.reduce((s, p) => s + canonicalMomentum(p, p, DEFAULT_DOUBLEWELL), 0);
      const collideTS = tsMethod === 'axisymmetric' ? collideAxisymmetricCell : collideCoulombCell;
      const d = collideTS(
        a,
        1e18,
        10,
        1e-7,
        () => ra.random(),
        (pa, pb, impulse) => {
          const ia = pa as (typeof a)[number],
            ib = pb as (typeof a)[number];
          const radialGap =
            Math.hypot(ia.position[0], ia.position[1]) - Math.hypot(ib.position[0], ib.position[1]);
          const separation =
            tsMethod === 'axisymmetric'
              ? Math.hypot(radialGap, ia.position[2] - ib.position[2])
              : Math.hypot(
                  ia.position[0] - ib.position[0],
                  ia.position[1] - ib.position[1],
                  ia.position[2] - ib.position[2],
                );
          const torque =
            tsMethod === 'axisymmetric'
              ? radialGap * impulse[1]
              : (ia.position[0] - ib.position[0]) * impulse[1] -
                (ia.position[1] - ib.position[1]) * impulse[0];
          expectedStats[7] += Math.abs(torque);
          expectedStats[8] += torque * torque;
          expectedStats[9] += separation * separation;
          expectedStats[10] = Math.max(expectedStats[10], separation);
          expectedStats[11] += radialGap * radialGap;
          expectedStats[12] = Math.max(expectedStats[12], Math.abs(radialGap));
        },
        tsScattering,
      );
      const afterP = a.reduce((s, p) => s + canonicalMomentum(p, p, DEFAULT_DOUBLEWELL), 0);
      expectedStats.splice(
        0,
        7,
        d.pairs,
        d.maxVariance,
        d.meanVariance,
        d.largeAnglePairs,
        d.unpaired,
        d.zeroRelativePairs,
        afterP - beforeP,
      );

      const statePtr = ax.mass_axisym_alloc(9 * n);
      const workLen = 3 + 5 * Math.floor(n / 2),
        outLen = 7 * Math.floor(n / 2);
      const workPtr = ax.mass_axisym_alloc(workLen);
      const outPtr = ax.mass_axisym_alloc(outLen);
      const memPtr = ax.mass_axisym_alloc(3 * n);
      const statsPtr = ax.mass_axisym_alloc(13);
      try {
        const stateView = new Float64Array(ax.memory.buffer, statePtr, 9 * n);
        b.forEach((p, i) =>
          stateView.set([p.massU, p.chargeState, ...p.position, ...p.velocity, 1], 9 * i),
        );
        const statsView = new Float64Array(ax.memory.buffer, statsPtr, 13);
        statsView.fill(0);
        statsView[4] = n % 2;
        if (n >= 2) {
          const memView = new Float64Array(ax.memory.buffer, memPtr, 3 * n);
          for (let i = 0; i < n; i++) memView[i] = i;
          for (let i = n - 1; i > 0; i--) memView[2 * n + i - 1] = rb.random();
          const workView = new Float64Array(ax.memory.buffer, workPtr, workLen);
          const outView = new Float64Array(ax.memory.buffer, outPtr, outLen);
          workView[0] = 1e18 * (n % 2 ? 1 : (n - 1) / n);
          workView[1] = 10;
          workView[2] = 1e-7;
          assert.equal(
            ax.mass_resident_prepare_mode(
              statePtr,
              9 * n,
              workPtr,
              workLen,
              outPtr,
              outLen,
              memPtr,
              3 * n,
              cm,
              sm,
            ),
            0,
          );
          for (let p = 0; p < Math.floor(n / 2); p++) {
            if (outView[7 * p + 6] !== 0) {
              for (let j = 0; j < drawsPerPair; j++) workView[3 + 5 * p + 2 + j] = rb.random();
            }
          }
          assert.equal(
            ax.mass_resident_cell_mode(
              statePtr,
              9 * n,
              workPtr,
              workLen,
              outPtr,
              outLen,
              memPtr,
              n,
              DEFAULT_DOUBLEWELL.magneticT,
              statsPtr,
              cm,
              sm,
            ),
            0,
          );
        }
        assert.equal(
          rb.draws,
          ra.draws,
          `RNG draw count mismatch for ${tsMethod}/${tsScattering} n=${n}`,
        );
        for (let k = 0; k < 13; k++)
          near(
            statsView[k],
            expectedStats[k],
            1e-10,
            1e-12,
            `${tsMethod}/${tsScattering} n=${n} stats[${k}]`,
          );
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < 3; j++)
            near(
              stateView[9 * i + 5 + j],
              a[i].velocity[j],
              1e-10,
              1e-9,
              `${tsMethod}/${tsScattering} n=${n} ion ${i} v[${j}]`,
            );
        }
      } finally {
        ax.mass_axisym_free(statePtr, 9 * n);
        ax.mass_axisym_free(workPtr, workLen);
        ax.mass_axisym_free(outPtr, outLen);
        ax.mass_axisym_free(memPtr, 3 * n);
        ax.mass_axisym_free(statsPtr, 13);
      }
    }
  }
});

test('Full double-well simulation parity: Rust/WASM vs typescript-reference for axisymmetric & Nanbu modes', async () => {
  const cases: { name: string; overrides: Partial<DoublewellConfig> }[] = [
    {
      name: 'axisymmetric + takizuka-abe',
      overrides: { collisionMethod: 'axisymmetric', collisionScattering: 'takizuka-abe' },
    },
    {
      name: 'fixed + nanbu',
      overrides: { collisionMethod: 'fixed', collisionScattering: 'nanbu' },
    },
    {
      name: 'axisymmetric + nanbu',
      overrides: { collisionMethod: 'axisymmetric', collisionScattering: 'nanbu' },
    },
    {
      name: 'axisymmetric + nanbu (source-aligned)',
      overrides: {
        collisionMethod: 'axisymmetric',
        collisionScattering: 'nanbu',
        collisionSourceAligned: true,
      },
    },
    {
      name: 'axisymmetric + nanbu (closed equilibrium)',
      overrides: {
        collisionMethod: 'axisymmetric',
        collisionScattering: 'nanbu',
        initialState: 'equilibrium',
        boundary: 'closed',
        rotationMode: 'common',
        rotationRadS: -10000,
        beamEV: 0,
      },
    },
  ];

  for (const { name, overrides } of cases) {
    const config: DoublewellConfig = {
      ...DEFAULT_DOUBLEWELL,
      particlesPerSpecies: 32,
      duration: 2e-5,
      ...overrides,
    };
    const ref = simulateDoublewell(config);
    const wasm = await simulateDoublewellWasm(config);

    // Exact particle inventory
    for (let i = 0; i < 2; i++) {
      assert.deepEqual(
        [
          wasm.species[i].injected,
          wasm.species[i].active,
          wasm.species[i].wall,
          wasm.species[i].end,
          wasm.species[i].source,
        ],
        [
          ref.species[i].injected,
          ref.species[i].active,
          ref.species[i].wall,
          ref.species[i].end,
          ref.species[i].source,
        ],
        `${name}: species ${i} inventory`,
      );
    }

    // Exact integer collision counts
    for (const key of [
      'pairs',
      'largeAnglePairs',
      'unpairedIonSteps',
      'activeIonSteps',
      'maxCellOccupancy',
    ] as const) {
      assert.equal(wasm.collisions[key], ref.collisions[key], `${name}: collisions.${key}`);
    }

    // Continuous collision diagnostics
    for (const key of [
      'maxVariance',
      'maxCellDensityM3',
      'pairSeparationSquaredSumM2',
      'maxPairSeparationM',
      'pairRadialSeparationSquaredSumM2',
      'maxPairRadialSeparationM',
    ] as const) {
      near(wasm.collisions[key], ref.collisions[key], 1e-10, 1e-12, `${name}: collisions.${key}`);
    }

    // Energy and canonical momentum conservation & moments
    const lastRef = ref.history.at(-1)!;
    near(
      wasm.initialMoments.energyJ * wasm.weight,
      ref.conservation.initialEnergyJ,
      1e-10,
      1e-12,
      `${name}: initialEnergyJ`,
    );
    near(
      wasm.initialMoments.canonicalMomentum * wasm.weight,
      ref.conservation.initialCanonicalMomentum,
      1e-10,
      1e-12,
      `${name}: initialCanonicalMomentum`,
    );
    near(
      wasm.energyOut * wasm.weight,
      ref.conservation.energyOutJ,
      1e-10,
      1e-12,
      `${name}: energyOutJ`,
    );
    near(
      wasm.momentumOut * wasm.weight,
      ref.conservation.canonicalMomentumOut,
      1e-10,
      1e-12,
      `${name}: canonicalMomentumOut`,
    );
    near(
      wasm.collisionTorque * wasm.weight,
      ref.conservation.collisionTorque,
      1e-10,
      1e-12,
      `${name}: collisionTorque`,
    );
    near(
      wasm.absoluteCellTorque * wasm.weight,
      ref.conservation.absoluteCellTorque,
      1e-10,
      1e-12,
      `${name}: absoluteCellTorque`,
    );
    near(
      wasm.absolutePairTorque * wasm.weight,
      ref.conservation.absolutePairTorque,
      1e-10,
      1e-12,
      `${name}: absolutePairTorque`,
    );

    const energyScale = ref.conservation.energyScaleJ / wasm.weight;
    const momentumScale = ref.conservation.canonicalMomentumScale / wasm.weight;
    const wasmEnergyResidual =
      (wasm.finalMoments.energyJ + wasm.energyOut - wasm.initialMoments.energyJ) / energyScale;
    const wasmMomentumResidual =
      (wasm.finalMoments.canonicalMomentum +
        wasm.momentumOut -
        wasm.initialMoments.canonicalMomentum) /
      momentumScale;
    near(wasmEnergyResidual, lastRef.energyResidual, 1e-9, 1e-11, `${name}: final energyResidual`);
    near(
      wasmMomentumResidual,
      lastRef.momentumResidual,
      1e-9,
      1e-11,
      `${name}: final momentumResidual`,
    );

    for (let i = 0; i < 2; i++) {
      const ms = wasm.finalMoments.species[i],
        rs = lastRef.species[i];
      assert.equal(ms.active, rs.active, `${name}: final active species ${i}`);
      for (const field of [
        'meanRadius',
        'temperatureEV',
        'rotationRadS',
        'meanCanonicalMomentum',
      ] as const) {
        if (rs[field] === null) assert.equal(ms[field], null);
        else near(ms[field]!, rs[field]!, 1e-10, 1e-12, `${name}: species[${i}].${field}`);
      }
    }

    // Verify axisymmetric cylindrical regime sample count matches initial snapshot
    if (config.collisionMethod === 'axisymmetric') {
      assert.ok(wasm.initialRegimeSamples !== null);
      assert.equal(wasm.initialRegimeSamples.length, ref.spatialCollision.initial.occupiedCells);
    }
  }
});

test('Benchmark: TS reference vs Rust/WASM runtime for axisymmetric & Nanbu modes', async () => {
  const configs: { name: string; overrides: Partial<DoublewellConfig> }[] = [
    {
      name: 'axisymmetric + takizuka-abe',
      overrides: { collisionMethod: 'axisymmetric', collisionScattering: 'takizuka-abe' },
    },
    {
      name: 'fixed + nanbu',
      overrides: { collisionMethod: 'fixed', collisionScattering: 'nanbu' },
    },
    {
      name: 'axisymmetric + nanbu',
      overrides: { collisionMethod: 'axisymmetric', collisionScattering: 'nanbu' },
    },
  ];

  for (const { name, overrides } of configs) {
    const config: DoublewellConfig = {
      ...DEFAULT_DOUBLEWELL,
      particlesPerSpecies: 256,
      duration: 2e-5,
      ...overrides,
    };
    const t0 = performance.now();
    const ref = simulateDoublewell(config);
    const tsMs = performance.now() - t0;

    const t1 = performance.now();
    const wasm = await simulateDoublewellWasm(config);
    const wasmMs = performance.now() - t1;

    for (let i = 0; i < 2; i++) {
      assert.deepEqual(
        [
          wasm.species[i].injected,
          wasm.species[i].active,
          wasm.species[i].wall,
          wasm.species[i].end,
          wasm.species[i].source,
        ],
        [
          ref.species[i].injected,
          ref.species[i].active,
          ref.species[i].wall,
          ref.species[i].end,
          ref.species[i].source,
        ],
        `benchmark ${name}: species ${i} inventory`,
      );
    }
    assert.equal(wasm.collisions.pairs, ref.collisions.pairs, `benchmark ${name}: pairs`);
    near(
      wasm.collisionTorque * wasm.weight,
      ref.conservation.collisionTorque,
      1e-10,
      1e-12,
      `benchmark ${name}: collisionTorque`,
    );

    console.log(
      JSON.stringify({
        benchmark: name,
        particlesTotal: 2 * config.particlesPerSpecies,
        steps: Math.round(config.duration / config.dt),
        pairs: wasm.collisions.pairs,
        tsReferenceMs: Number(tsMs.toFixed(2)),
        rustWasmMs: Number(wasmMs.toFixed(2)),
        speedup: Number((tsMs / wasmMs).toFixed(2)),
      }),
    );
  }
});

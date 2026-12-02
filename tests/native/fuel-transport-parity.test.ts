import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { DEFAULT_FUEL_CENTRIFUGE, simulateFuelCentrifuge } from '../../src/fuel-centrifuge.js';
import {
  advanceFuelCoupledStep,
  advanceFuelRadialMass,
  simulateFuelTransport,
  type FuelTransportResult,
} from '../../src/fuel-transport.js';
import {
  advanceFuelLiner,
  createFuelLiner,
  initialFuelLinerEnergy,
} from '../../src/fuel-thermal.js';
import {
  DEFAULT_FUEL_THERMAL,
  simulateFuelOperation,
  type FuelOperation,
} from '../../src/fuel-operation.js';
import {
  createRustFuelTransportKernel,
  type FuelTransportExports,
  type RustFuelTransportKernel,
} from '../../src/rust-fuel-transport.js';

const REL_TOL = 1e-11;
const ABS_FLOOR = 1e-13;

function assertDeepNear(
  actual: unknown,
  expected: unknown,
  path = 'root',
  relTol = REL_TOL,
  absFloor = ABS_FLOOR,
  energyScaleHint = 0,
): void {
  if (typeof actual === 'number' && typeof expected === 'number') {
    assert.ok(
      Number.isFinite(actual) && Number.isFinite(expected),
      `${path}: non-finite ${actual} vs ${expected}`,
    );
    const scale = Math.max(Math.abs(actual), Math.abs(expected));
    const diff = Math.abs(actual - expected);
    // Conservation residuals near machine zero are bounded relative to the parent ledger's total energy scale.
    const isResidualField =
      path.endsWith('residualJ') ||
      path.endsWith('residualKgM2S') ||
      path.endsWith('relativeResidual') ||
      path.endsWith('Balance') ||
      path.endsWith('maxBalanceError') ||
      path.endsWith('maxAngularMomentumRelativeError') ||
      path.endsWith('maxEnergyRelativeError');
    const limit = isResidualField
      ? Math.max(2e-11, relTol * Math.max(scale, energyScaleHint))
      : Math.max(absFloor, relTol * scale);
    assert.ok(diff <= limit, `${path}: ${actual} vs ${expected} (diff=${diff}, limit=${limit})`);
    return;
  }
  if (Array.isArray(actual) && Array.isArray(expected)) {
    assert.equal(
      actual.length,
      expected.length,
      `${path}: length ${actual.length} vs ${expected.length}`,
    );
    for (let i = 0; i < actual.length; i++) {
      assertDeepNear(actual[i], expected[i], `${path}[${i}]`, relTol, absFloor, energyScaleHint);
    }
    return;
  }
  if (actual && expected && typeof actual === 'object' && typeof expected === 'object') {
    const aObj = actual as Record<string, unknown>;
    const eObj = expected as Record<string, unknown>;
    assert.deepEqual(Object.keys(aObj).sort(), Object.keys(eObj).sort(), `${path}: keys mismatch`);
    let childScale = energyScaleHint;
    if (typeof eObj.linerEnergyJ === 'number' && typeof eObj.gasEnergyJ === 'number') {
      childScale = Math.max(childScale, Math.abs(eObj.linerEnergyJ) + Math.abs(eObj.gasEnergyJ));
    } else if (typeof eObj.kineticJ === 'number' && typeof eObj.driveWorkJ === 'number') {
      childScale = Math.max(childScale, Math.abs(eObj.kineticJ) + Math.abs(eObj.driveWorkJ));
    }
    for (const key of Object.keys(eObj)) {
      assertDeepNear(aObj[key], eObj[key], `${path}.${key}`, relTol, absFloor, childScale);
    }
    return;
  }
  assert.deepEqual(actual, expected, `${path}: ${String(actual)} vs ${String(expected)}`);
}

function isFuelTransportExports(exports: WebAssembly.Exports): exports is FuelTransportExports {
  return (
    'memory' in exports &&
    typeof exports.mass_particles_alloc === 'function' &&
    typeof exports.mass_particles_free === 'function' &&
    typeof exports.fuel_transport_advance_radial === 'function' &&
    typeof exports.fuel_transport_advance_coupled === 'function' &&
    typeof exports.fuel_transport_advance_liner === 'function' &&
    typeof exports.fuel_transport_simulate === 'function' &&
    typeof exports.fuel_transport_simulate_operation === 'function'
  );
}

async function loadFuelTransportKernel(): Promise<RustFuelTransportKernel> {
  const crateRoot = new URL('../../scientific/rust-particles/', import.meta.url);
  const candidates = [
    new URL('target/wasm32-unknown-unknown/release/mass_particles.wasm', crateRoot),
    new URL('browser/mass_particles.wasm', crateRoot),
  ];
  for (const url of candidates) {
    const p = fileURLToPath(url);
    if (!existsSync(p)) continue;
    const bytes = readFileSync(p);
    const { instance } = await WebAssembly.instantiate(bytes, {});
    if (isFuelTransportExports(instance.exports)) {
      return createRustFuelTransportKernel(instance.exports);
    }
  }
  // Standalone fallback when fuel_transport.rs is not yet linked into mass_particles.wasm.
  const srcPath = fileURLToPath(new URL('src/fuel_transport.rs', crateRoot));
  const outPath = join(tmpdir(), `fuel_transport_parity_${process.pid}.wasm`);
  const cargoBin = `${process.env.HOME ?? ''}/.cargo/bin`;
  const env = { ...process.env, PATH: `${cargoBin}:${process.env.PATH ?? ''}` };
  try {
    execFileSync(
      'rustc',
      [
        '+1.100.1',
        '--edition',
        '2024',
        '--target',
        'wasm32-unknown-unknown',
        '--crate-type',
        'cdylib',
        '-O',
        '--cfg',
        'fuel_transport_standalone',
        srcPath,
        '-o',
        outPath,
      ],
      { env, stdio: 'pipe' },
    );
    const bytes = readFileSync(outPath);
    const { instance } = await WebAssembly.instantiate(bytes, {});
    assert.ok(
      isFuelTransportExports(instance.exports),
      'Compiled standalone WASM missing expected exports',
    );
    return createRustFuelTransportKernel(instance.exports);
  } finally {
    if (existsSync(outPath)) unlinkSync(outPath);
  }
}

const kernelPromise = loadFuelTransportKernel();

function measurePair<T>(
  label: string,
  runTs: () => T,
  runRust: () => T,
  warmup = 1,
): { ts: T; rust: T; tsMs: number; rustMs: number } {
  for (let i = 0; i < warmup; i++) {
    runTs();
    runRust();
  }
  const t0 = performance.now();
  const ts = runTs();
  const tsMs = performance.now() - t0;
  const t1 = performance.now();
  const rust = runRust();
  const rustMs = performance.now() - t1;
  const speedup = tsMs / Math.max(rustMs, 1e-6);
  console.log(
    `[fuel-transport parity] ${label}: TS=${tsMs.toFixed(2)} ms, Rust/WASM=${rustMs.toFixed(2)} ms (${speedup.toFixed(2)}x)`,
  );
  return { ts, rust, tsMs, rustMs };
}

function assertTransportParity(
  rust: FuelTransportResult,
  ts: FuelTransportResult,
  label: string,
): void {
  assertDeepNear(rust, ts, label);
  // Explicitly verify critical physical outputs at < 1e-11 relative tolerance.
  const rs = rust.snapshots.at(-1)!;
  const tsSnap = ts.snapshots.at(-1)!;
  assertDeepNear(rs.lightMass, tsSnap.lightMass, `${label}.final.lightMass`, 1e-11, 1e-15);
  assertDeepNear(rs.heavyMass, tsSnap.heavyMass, `${label}.final.heavyMass`, 1e-11, 1e-15);
  assertDeepNear(rs.ionRadS, tsSnap.ionRadS, `${label}.final.ionRadS`, 1e-11, 1e-14);
  assertDeepNear(rs.neutralRadS, tsSnap.neutralRadS, `${label}.final.neutralRadS`, 1e-11, 1e-14);
  assertDeepNear(rs.collection, tsSnap.collection, `${label}.final.collection`, 1e-11, 1e-14);
  assertDeepNear(rs.energy, tsSnap.energy, `${label}.final.energy`, 1e-11, 1e-13);
  if (tsSnap.thermal) {
    assert.ok(rs.thermal, `${label}.final.thermal missing`);
    assertDeepNear(rs.thermal.gasK, tsSnap.thermal.gasK, `${label}.final.gasK`, 1e-11, 1e-12);
    assertDeepNear(rs.thermal.linerK, tsSnap.thermal.linerK, `${label}.final.linerK`, 1e-11, 1e-12);
    assertDeepNear(
      rs.thermal.pressurePa,
      tsSnap.thermal.pressurePa,
      `${label}.final.pressurePa`,
      1e-11,
      1e-12,
    );
  }
}

test('single-step kernels (radial SG, coupled step, tungsten liner) match TypeScript', async () => {
  const kernel = await kernelPromise;
  const n = 64;
  const mass = Array.from({ length: n }, (_, i) => (i + 1) / ((n * (n + 1)) / 2));
  const tsRadial = advanceFuelRadialMass(mass, 3.2, (4 * 0.02) / 0.12 ** 2, 0.005);
  const rustRadial = kernel.advanceRadialMass(mass, 3.2, (4 * 0.02) / 0.12 ** 2, 0.005);
  assertDeepNear(rustRadial, tsRadial, 'advanceRadialMass');

  const rotor = simulateFuelCentrifuge({ ...DEFAULT_FUEL_CENTRIFUGE, currentA: 0.05 });
  const model = {
    radiusM: rotor.config.radiusM,
    gasK: rotor.config.gasK,
    lightFraction: rotor.config.lightFraction,
    diffusivityM2S: rotor.config.radialDiffusivityM2S,
    speciesMassKg: rotor.pair.masses.map((m) => m * 1.66053906892e-27),
    mechanics: {
      ii: rotor.mechanics.ii,
      nn: rotor.mechanics.nn,
      gamma: rotor.mechanics.gamma,
      drag: rotor.mechanics.drag,
      torque: rotor.mechanics.torque,
    },
  };
  const state = {
    lightMass: Array<number>(n).fill(1 / n),
    heavyMass: Array<number>(n).fill(1 / n),
    ionAngularMomentumKgM2S: 1e-7,
    neutralAngularMomentumKgM2S: 2e-6,
  };
  const { faceTransfers: _ft, ...tsStep } = advanceFuelCoupledStep(model, state, 0.004);
  const rustStep = kernel.advanceCoupledStep(model, state, 0.004);
  assertDeepNear(rustStep, tsStep, 'advanceCoupledStep');

  const grid = createFuelLiner({ radiusM: 0.12, lengthM: 0.8, thicknessM: 0.005, cells: 12 });
  const oldEnergy = initialFuelLinerEnergy(grid, 650);
  const boundary = { gasWallWK: 1.5, coolingWK: 2.0, coolantK: 420 };
  const tsLiner = advanceFuelLiner(grid, oldEnergy, 1150, 8.5, 0.02, boundary);
  const rustLiner = kernel.advanceLiner(grid, oldEnergy, 1150, 8.5, 0.02, boundary);
  assertDeepNear(rustLiner, tsLiner, 'advanceFuelLiner');
});

test('(a) isothermal 2-species lithium separation parity and speedup', async () => {
  const kernel = await kernelPromise;
  const rotor = simulateFuelCentrifuge({
    ...DEFAULT_FUEL_CENTRIFUGE,
    pair: 'lithium',
    currentA: 0.06,
    durationS: 1.0,
  });
  const options = { cells: 128, steps: 1024 };
  const { ts, rust } = measurePair(
    '(a) isothermal 6Li/7Li (128 cells x 1024 steps)',
    () => simulateFuelTransport(rotor, options),
    () => kernel.simulateTransport(rotor, options),
  );
  assertTransportParity(rust, ts, 'isothermal-lithium');
});

test('(b) evolving gas + bulk liner temperature parity and speedup', async () => {
  const kernel = await kernelPromise;
  const rotor = simulateFuelCentrifuge({
    ...DEFAULT_FUEL_CENTRIFUGE,
    pair: 'lithium',
    currentA: 0.05,
    gasK: 500,
    linerK: 700,
    durationS: 0.8,
  });
  const op: FuelOperation = {
    schemaVersion: 1,
    events: [],
    thermal: {
      ...DEFAULT_FUEL_THERMAL,
      enabled: true,
      wallCapacityJK: 12,
      gasWallWK: 0.25,
      coolingWK: 1.2,
      coolantK: 480,
    },
  };
  const options = { cells: 64, steps: 512 };
  const { ts, rust } = measurePair(
    '(b) lumped gas + bulk liner (64 cells x 512 steps)',
    () => simulateFuelOperation(rotor, op, options),
    () => kernel.simulateOperation(rotor, op, options),
  );
  assertTransportParity(rust, ts, 'lumped-thermal');
});

test('(c) radial tungsten liner conduction parity and speedup', async () => {
  const kernel = await kernelPromise;
  const rotor = simulateFuelCentrifuge({
    ...DEFAULT_FUEL_CENTRIFUGE,
    pair: 'dt',
    currentA: 0.05,
    gasK: 550,
    linerK: 800,
    durationS: 0.6,
  });
  const op: FuelOperation = {
    schemaVersion: 1,
    events: [],
    thermal: {
      ...DEFAULT_FUEL_THERMAL,
      enabled: true,
      gasWallWK: 0.5,
      coolingWK: 2.0,
      coolantK: 450,
      spatial: { material: 'tungsten', thicknessM: 0.008, cells: 16 },
    },
  };
  const options = { cells: 64, steps: 512 };
  const { ts, rust } = measurePair(
    '(c) radial tungsten liner (64 gas x 16 W cells x 512 steps)',
    () => simulateFuelOperation(rotor, op, options),
    () => kernel.simulateOperation(rotor, op, options),
  );
  assertTransportParity(rust, ts, 'radial-tungsten-liner');
});

test('(d) hot-wall transient (lumped gas + spatial gas with adaptive BE) parity and speedup', async () => {
  const kernel = await kernelPromise;
  const rotorHotLumped = simulateFuelCentrifuge({
    ...DEFAULT_FUEL_CENTRIFUGE,
    pair: 'lithium',
    currentA: 0.04,
    gasK: 500,
    linerK: 1500,
    durationS: 0.5,
  });
  const opHotLumped: FuelOperation = {
    schemaVersion: 1,
    events: [],
    thermal: {
      ...DEFAULT_FUEL_THERMAL,
      enabled: true,
      gasWallWK: 0.8,
      coolingWK: 1.5,
      coolantK: 500,
      spatial: { material: 'tungsten', thicknessM: 0.006, cells: 12 },
    },
  };
  const hotLumpedOpts = { cells: 64, steps: 256 };
  const resLumped = measurePair(
    '(d1) hot-wall transient lumped gas (1500K W -> 500K gas)',
    () => simulateFuelOperation(rotorHotLumped, opHotLumped, hotLumpedOpts),
    () => kernel.simulateOperation(rotorHotLumped, opHotLumped, hotLumpedOpts),
  );
  assertTransportParity(resLumped.rust, resLumped.ts, 'hot-wall-lumped');

  const rotorHotSpatial = simulateFuelCentrifuge({
    ...DEFAULT_FUEL_CENTRIFUGE,
    pair: 'dt',
    currentA: 0.04,
    gasK: 500,
    linerK: 1400,
    durationS: 0.25,
  });
  const opHotSpatial: FuelOperation = {
    schemaVersion: 1,
    events: [],
    thermal: {
      ...DEFAULT_FUEL_THERMAL,
      enabled: true,
      gasWallWK: 0.6,
      coolingWK: 1.5,
      coolantK: 450,
      spatial: { material: 'tungsten', thicknessM: 0.005, cells: 8 },
      gas: { conductivityWMK: 0.1 },
    },
  };
  const hotSpatialOpts = { cells: 32, steps: 64 };
  const resSpatial = measurePair(
    '(d2) hot-wall spatial gas + W liner (32 gas x 8 W cells)',
    () => simulateFuelOperation(rotorHotSpatial, opHotSpatial, hotSpatialOpts),
    () => kernel.simulateOperation(rotorHotSpatial, opHotSpatial, hotSpatialOpts),
  );
  assertTransportParity(resSpatial.rust, resSpatial.ts, 'hot-wall-spatial');

  const opHotAdaptive: FuelOperation = {
    ...opHotSpatial,
    thermal: {
      ...opHotSpatial.thermal!,
      gas: {
        conductivityWMK: 0.1,
        accuracy: { relativeTolerance: 1e-3, temperatureToleranceK: 1e-2 },
      },
    },
  };
  const resAdaptive = measurePair(
    '(d3) hot-wall spatial gas + W liner + BE step doubling',
    () => simulateFuelOperation(rotorHotSpatial, opHotAdaptive, hotSpatialOpts),
    () => kernel.simulateOperation(rotorHotSpatial, opHotAdaptive, hotSpatialOpts),
  );
  // Base-grid snapshots match at < 1e-11; adaptive interior step times can drift by ~1e-10 from libm ULP differences in proposalS.
  assertDeepNear(
    resAdaptive.rust.snapshots,
    resAdaptive.ts.snapshots,
    'hot-wall-adaptive.snapshots',
    1e-11,
    1e-13,
  );
  assertDeepNear(
    resAdaptive.rust.timeControl,
    resAdaptive.ts.timeControl,
    'hot-wall-adaptive.timeControl',
    1e-10,
    1e-13,
  );
  assertDeepNear(
    resAdaptive.rust.checkpoints,
    resAdaptive.ts.checkpoints,
    'hot-wall-adaptive.checkpoints',
    1e-9,
    1e-11,
  );
});

test('(e) pulsed/staged operation events and mid-run resume parity and speedup', async () => {
  const kernel = await kernelPromise;
  const events = [
    { timeS: 0.15, currentA: 0.08 },
    { timeS: 0.35, currentA: 0.01 },
    { timeS: 0.55, currentA: 0.07 },
    { timeS: 0.75, currentA: 0.0 },
  ];
  const rotor = simulateFuelCentrifuge(
    {
      ...DEFAULT_FUEL_CENTRIFUGE,
      pair: 'lithium',
      currentA: 0.03,
      gasK: 520,
      linerK: 900,
      durationS: 1.0,
    },
    events,
  );
  const op: FuelOperation = {
    schemaVersion: 1,
    events,
    thermal: {
      ...DEFAULT_FUEL_THERMAL,
      enabled: true,
      gasWallWK: 0.3,
      coolingWK: 1.5,
      coolantK: 500,
      spatial: { material: 'tungsten', thicknessM: 0.005, cells: 10 },
    },
  };
  const options = { cells: 64, steps: 512 };
  const { ts, rust } = measurePair(
    '(e) pulsed/staged 4-event tungsten operation (64 cells x 512 steps)',
    () => simulateFuelOperation(rotor, op, options),
    () => kernel.simulateOperation(rotor, op, options),
  );
  assertTransportParity(rust, ts, 'pulsed-staged-events');

  // Also verify mid-run resume with a branched later intervention!
  const branchedEvents = [
    { timeS: 0.15, currentA: 0.08 },
    { timeS: 0.35, currentA: 0.01 },
    { timeS: 0.5, currentA: 0.09 },
  ];
  const branchedOp: FuelOperation = { ...op, events: branchedEvents };
  const tsResume = simulateFuelOperation(rotor, branchedOp, options, { transport: ts, timeS: 0.4 });
  const rustResume = kernel.simulateOperation(rotor, branchedOp, options, {
    transport: rust,
    timeS: 0.4,
  });
  assertTransportParity(rustResume, tsResume, 'pulsed-staged-resume');
});

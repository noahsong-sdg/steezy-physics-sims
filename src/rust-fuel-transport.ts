import type { simulateFuelCentrifuge } from './fuel-centrifuge.js';
import {
  fuelTransportCollection,
  fuelTransportSnapshot,
  sampleFuelTransport,
  simulateFuelTransport,
  type FuelCoupledParameters,
  type FuelCoupledState,
  type FuelLedger,
  type FuelThermalState,
  type FuelTransportCheckpoint,
  type FuelTransportOptions,
  type FuelTransportResult,
  type FuelTransportSnapshot,
} from './fuel-transport.js';
import {
  createFuelLiner,
  fuelLinerState,
  initialFuelLinerEnergy,
  type FuelLinerBoundary,
  type FuelLinerGrid,
  type FuelLinerState,
} from './fuel-thermal.js';
import { fuelGasState } from './fuel-gas.js';
import {
  DEFAULT_FUEL_THERMAL,
  validateFuelOperation,
  type FuelOperation,
  type FuelResume,
} from './fuel-operation.js';

const K = 1.380649e-23;

type RotorResult = ReturnType<typeof simulateFuelCentrifuge>;

/** Minimal WASM export contract required by the Rust fuel transport/thermal solver. */
export interface FuelTransportExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  mass_particles_alloc: (length: number) => number;
  mass_particles_free: (pointer: number, length: number) => void;
  fuel_transport_advance_radial: (
    massPtr: number,
    n: number,
    beta: number,
    diffusionRateS: number,
    dtS: number,
    outPtr: number,
  ) => number;
  fuel_transport_advance_coupled: (
    paramsPtr: number,
    paramsLen: number,
    stateInPtr: number,
    stateInLen: number,
    stateOutPtr: number,
    stateOutLen: number,
  ) => number;
  fuel_transport_advance_liner: (
    gridPtr: number,
    gridLen: number,
    oldEnergyPtr: number,
    nCells: number,
    gasK: number,
    dragEnergyJ: number,
    dtS: number,
    gasWallWK: number,
    coolingWK: number,
    coolantK: number,
    outPtr: number,
    outLen: number,
  ) => number;
  fuel_transport_simulate: (
    paramsPtr: number,
    paramsLen: number,
    outPtr: number,
    outLen: number,
  ) => number;
  fuel_transport_simulate_operation: (
    paramsPtr: number,
    paramsLen: number,
    eventsPtr: number,
    eventsLen: number,
    initPtr: number,
    initLen: number,
    metaOutPtr: number,
    metaOutLen: number,
    resultPtrOut: number,
    resultLenOut: number,
  ) => number;
}

export interface RustFuelTransportKernel {
  advanceRadialMass(
    mass: readonly number[],
    beta: number,
    diffusionRateS: number,
    dtS: number,
  ): number[];
  advanceCoupledStep(
    model: FuelCoupledParameters,
    state: FuelCoupledState,
    dtS: number,
  ): {
    lightMass: number[];
    heavyMass: number[];
    neutralInertiaKgM2: number;
    ionRadS: number;
    neutralRadS: number;
    ionAngularMomentumKgM2S: number;
    neutralAngularMomentumKgM2S: number;
    driveImpulseKgM2S: number;
    dragImpulseKgM2S: number;
    energyIncrement: {
      driveWorkJ: number;
      slipDissipationJ: number;
      dragDissipationJ: number;
      redistributionWorkJ: number;
      numericalDissipationJ: number;
    };
    iterations: number;
  };
  advanceLiner(
    grid: FuelLinerGrid,
    oldCellEnergyJ: readonly number[],
    gasK: number,
    dragEnergyJ: number,
    dtS: number,
    boundary: FuelLinerBoundary,
  ): FuelLinerState & {
    gasK: number;
    gasExchangeJ: number;
    coolingEnergyJ: number;
    residualJ: number;
    payload: undefined;
    iterations: number;
  };
  simulateTransport(result: RotorResult, options?: FuelTransportOptions): FuelTransportResult;
  simulateOperation(
    rotor: RotorResult,
    operation: FuelOperation,
    options?: FuelTransportOptions,
    resume?: FuelResume,
  ): FuelTransportResult;
}

const ERROR_MESSAGES: Record<number, string> = {
  1: 'Invalid fuel transport/thermal input argument or buffer size.',
  2: 'Transport or thermal stiffness exceeds the floating-point domain.',
  3: 'Transport step failed positivity or inventory conservation; reduce the time step.',
  4: 'Coupled rotor solve did not converge; refine the time step.',
  5: 'Coupled rotor exceeds the finite numerical domain.',
  6: 'Solid tungsten liner temperature/enthalpy left the 300–1900 K domain.',
  7: 'Coupled thermal solve failed to converge or conserve energy.',
  8: 'Ion speed exceeds the nonrelativistic operating model.',
  9: 'Timestep control exceeded floating-point resolution or step budget.',
  10: 'Operating history failed inventory, mechanical, or thermal conservation.',
};

function throwForCode(code: number): never {
  throw new RangeError(
    ERROR_MESSAGES[code] ?? `Rust fuel transport solver failed with code ${code}.`,
  );
}

function resolution(value: number, name: string, min: number, max: number) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer in [${min}, ${max}].`);
  }
}

function sum(values: readonly number[]): number {
  let total = 0;
  for (let i = 0; i < values.length; i++) total += values[i];
  return total;
}

function relativeError(error: number, scale: number): number {
  return scale > 0 ? Math.abs(error) / scale : error === 0 ? 0 : Infinity;
}

function ratio(a: number, b: number): number | null {
  return b > 0 ? a / b : null;
}

function expectedTransportSnapshots(steps: number, durationS: number): number {
  if (durationS === 0) return 1;
  const stride = Math.max(1, Math.ceil(steps / 100));
  return 1 + Math.floor(steps / stride) + (steps % stride !== 0 ? 1 : 0);
}

function allocBuffer(exports: FuelTransportExports, length: number): number {
  if (length === 0) return 0;
  const ptr = exports.mass_particles_alloc(length);
  if (!ptr) throw new RangeError('WASM allocation failed.');
  return ptr;
}

function freeBuffer(exports: FuelTransportExports, pointer: number, length: number): void {
  if (pointer !== 0 && length > 0) {
    exports.mass_particles_free(pointer, length);
  }
}

/** Single implicit Scharfetter–Gummel radial step executed in Rust/WASM. */
export function rustAdvanceFuelRadialMass(
  exports: FuelTransportExports,
  mass: readonly number[],
  beta: number,
  diffusionRateS: number,
  dtS: number,
): number[] {
  const n = mass.length;
  resolution(n, 'radial cells', 2, 1024);
  let inPtr = 0;
  let outPtr = 0;
  try {
    inPtr = allocBuffer(exports, n);
    outPtr = allocBuffer(exports, n);
    new Float64Array(exports.memory.buffer, inPtr, n).set(mass);
    const code = exports.fuel_transport_advance_radial(inPtr, n, beta, diffusionRateS, dtS, outPtr);
    if (code !== 0) throwForCode(code);
    return Array.from(new Float64Array(exports.memory.buffer, outPtr, n));
  } finally {
    freeBuffer(exports, outPtr, n);
    freeBuffer(exports, inPtr, n);
  }
}

/** Single coupled two-rotor + isothermal radial SG step executed in Rust/WASM. */
export function rustAdvanceFuelCoupledStep(
  exports: FuelTransportExports,
  model: FuelCoupledParameters,
  state: FuelCoupledState,
  dtS: number,
) {
  if (model.gasTemperaturesK || model.gasTemperatureBasis) {
    throw new RangeError(
      'rustAdvanceFuelCoupledStep supports isothermal parameters; use rustSimulateFuelOperation for spatial gas.',
    );
  }
  const n = state.lightMass.length;
  resolution(n, 'radial cells', 2, 1024);
  if (state.heavyMass.length !== n) throw new RangeError('Species must share a radial grid.');
  const paramsLen = 13;
  const stateInLen = 2 * n + 2;
  const stateOutLen = 2 * n + 13;
  let paramsPtr = 0;
  let stateInPtr = 0;
  let stateOutPtr = 0;
  try {
    paramsPtr = allocBuffer(exports, paramsLen);
    stateInPtr = allocBuffer(exports, stateInLen);
    stateOutPtr = allocBuffer(exports, stateOutLen);
    const { ii, nn, gamma, drag, torque } = model.mechanics;
    new Float64Array(exports.memory.buffer, paramsPtr, paramsLen).set([
      n,
      model.radiusM,
      model.gasK,
      model.lightFraction,
      model.diffusivityM2S,
      model.speciesMassKg[0],
      model.speciesMassKg[1],
      ii,
      nn,
      gamma,
      drag,
      torque,
      dtS,
    ]);
    const inView = new Float64Array(exports.memory.buffer, stateInPtr, stateInLen);
    inView.set(state.lightMass, 0);
    inView.set(state.heavyMass, n);
    inView[2 * n] = state.ionAngularMomentumKgM2S;
    inView[2 * n + 1] = state.neutralAngularMomentumKgM2S;

    const code = exports.fuel_transport_advance_coupled(
      paramsPtr,
      paramsLen,
      stateInPtr,
      stateInLen,
      stateOutPtr,
      stateOutLen,
    );
    if (code !== 0) throwForCode(code);

    const outView = new Float64Array(exports.memory.buffer, stateOutPtr, stateOutLen);
    const b = 2 * n;
    return {
      lightMass: Array.from(outView.subarray(0, n)),
      heavyMass: Array.from(outView.subarray(n, 2 * n)),
      neutralInertiaKgM2: outView[b],
      ionRadS: outView[b + 1],
      neutralRadS: outView[b + 2],
      ionAngularMomentumKgM2S: outView[b + 3],
      neutralAngularMomentumKgM2S: outView[b + 4],
      driveImpulseKgM2S: outView[b + 5],
      dragImpulseKgM2S: outView[b + 6],
      energyIncrement: {
        driveWorkJ: outView[b + 7],
        slipDissipationJ: outView[b + 8],
        dragDissipationJ: outView[b + 9],
        redistributionWorkJ: outView[b + 10],
        numericalDissipationJ: outView[b + 11],
      },
      iterations: Math.round(outView[b + 12]),
    };
  } finally {
    freeBuffer(exports, stateOutPtr, stateOutLen);
    freeBuffer(exports, stateInPtr, stateInLen);
    freeBuffer(exports, paramsPtr, paramsLen);
  }
}

/** Fixed-gas radial tungsten liner conduction step executed in Rust/WASM. */
export function rustAdvanceFuelLiner(
  exports: FuelTransportExports,
  grid: FuelLinerGrid,
  oldCellEnergyJ: readonly number[],
  gasK: number,
  dragEnergyJ: number,
  dtS: number,
  boundary: FuelLinerBoundary,
) {
  const nw = grid.massesKg.length;
  resolution(nw, 'liner cells', 2, 128);
  if (oldCellEnergyJ.length !== nw) {
    throw new RangeError('Liner energy state must match its radial grid.');
  }
  const gridLen = 3 * nw + 2;
  const outLen = 2 * nw + 10;
  let gridPtr = 0;
  let oldPtr = 0;
  let outPtr = 0;
  try {
    gridPtr = allocBuffer(exports, gridLen);
    oldPtr = allocBuffer(exports, nw);
    outPtr = allocBuffer(exports, outLen);
    const gridView = new Float64Array(exports.memory.buffer, gridPtr, gridLen);
    gridView[0] = grid.lengthM;
    gridView.set(grid.radiusEdgesM, 1);
    gridView.set(grid.radiusCentersM, 2 + nw);
    gridView.set(grid.massesKg, 2 + 2 * nw);
    new Float64Array(exports.memory.buffer, oldPtr, nw).set(oldCellEnergyJ);

    const code = exports.fuel_transport_advance_liner(
      gridPtr,
      gridLen,
      oldPtr,
      nw,
      gasK,
      dragEnergyJ,
      dtS,
      boundary.gasWallWK,
      boundary.coolingWK,
      boundary.coolantK,
      outPtr,
      outLen,
    );
    if (code !== 0) throwForCode(code);

    const outView = new Float64Array(exports.memory.buffer, outPtr, outLen);
    const b = 2 * nw;
    return {
      cellEnergyJ: Array.from(outView.subarray(0, nw)),
      temperatureK: Array.from(outView.subarray(nw, 2 * nw)),
      radiusM: [...grid.radiusCentersM],
      meanK: outView[b],
      innerK: outView[b + 1],
      outerK: outView[b + 2],
      energyJ: outView[b + 3],
      minK: outView[b + 4],
      maxK: outView[b + 5],
      gasK,
      gasExchangeJ: outView[b + 6],
      coolingEnergyJ: outView[b + 7],
      residualJ: outView[b + 8],
      payload: undefined,
      iterations: Math.round(outView[b + 9]),
    };
  } finally {
    freeBuffer(exports, outPtr, outLen);
    freeBuffer(exports, oldPtr, nw);
    freeBuffer(exports, gridPtr, gridLen);
  }
}

/** Drop-in Rust/WASM accelerator for `simulateFuelTransport`. */
export function rustSimulateFuelTransport(
  exports: FuelTransportExports,
  result: RotorResult,
  options: FuelTransportOptions = {},
): FuelTransportResult {
  const cells = options.cells ?? 64;
  const steps = options.steps ?? 512;
  resolution(cells, 'radial cells', 2, 1024);
  resolution(steps, 'transport steps', 1, 32768);
  const c = result.config;
  const base = simulateFuelTransport(
    { ...result, config: { ...c, durationS: 0 } },
    { cells, steps },
  );
  const { ii, nn, gamma, drag, torque } = result.mechanics;
  const numSnaps = expectedTransportSnapshots(steps, c.durationS);
  const recLen = 12 + 2 * cells;
  const paramsLen = 14;
  const outLen = 3 + numSnaps * recLen;

  let paramsPtr = 0;
  let outPtr = 0;
  try {
    paramsPtr = allocBuffer(exports, paramsLen);
    outPtr = allocBuffer(exports, outLen);
    new Float64Array(exports.memory.buffer, paramsPtr, paramsLen).set([
      cells,
      steps,
      c.durationS,
      c.radiusM,
      c.gasK,
      c.lightFraction,
      c.radialDiffusivityM2S,
      base.speciesMassKg[0],
      base.speciesMassKg[1],
      ii,
      nn,
      gamma,
      drag,
      torque,
    ]);
    const code = exports.fuel_transport_simulate(paramsPtr, paramsLen, outPtr, outLen);
    if (code !== 0) throwForCode(code);

    const outView = new Float64Array(exports.memory.buffer, outPtr, outLen);
    const written = Math.round(outView[0]);
    const maxCellExponent = outView[1];
    const maxCouplingIterations = Math.round(outView[2]);

    const model = {
      schemaVersion: base.schemaVersion,
      method: base.method,
      cells: base.cells,
      steps: base.steps,
      coupling: base.coupling,
      durationS: c.durationS,
      radiusM: base.radiusM,
      gasK: base.gasK,
      lightFraction: base.lightFraction,
      cutFraction: base.cutFraction,
      diffusivityM2S: base.diffusivityM2S,
      speciesMassKg: base.speciesMassKg,
      radiusEdgesM: base.radiusEdgesM,
      maxCellExponent,
      mechanics: base.mechanics,
      assumptions: base.assumptions,
    };

    const snapshots: FuelTransportSnapshot[] = [];
    let maxBalanceError = 0;
    let maxAngularMomentumRelativeError = 0;
    let maxEnergyRelativeError = 0;
    for (let s = 0; s < written; s++) {
      const off = 3 + s * recLen;
      const timeS = outView[off];
      const lightMass = Array.from(outView.subarray(off + 12, off + 12 + cells));
      const heavyMass = Array.from(outView.subarray(off + 12 + cells, off + 12 + 2 * cells));
      const state: FuelCoupledState = {
        lightMass,
        heavyMass,
        ionAngularMomentumKgM2S: outView[off + 1],
        neutralAngularMomentumKgM2S: outView[off + 2],
      };
      const ledger: FuelLedger = {
        driveImpulseKgM2S: outView[off + 3],
        dragImpulseKgM2S: outView[off + 4],
        ionPhaseRad: outView[off + 5],
        neutralPhaseRad: outView[off + 6],
        driveWorkJ: outView[off + 7],
        slipDissipationJ: outView[off + 8],
        dragDissipationJ: outView[off + 9],
        redistributionWorkJ: outView[off + 10],
        numericalDissipationJ: outView[off + 11],
      };
      const snap = fuelTransportSnapshot(model, timeS, state, ledger);
      snapshots.push(snap);
      maxBalanceError = Math.max(
        maxBalanceError,
        Math.abs(snap.balances.light - 1),
        Math.abs(snap.balances.heavy - 1),
      );
      maxAngularMomentumRelativeError = Math.max(
        maxAngularMomentumRelativeError,
        snap.angularMomentum.relativeResidual,
      );
      maxEnergyRelativeError = Math.max(maxEnergyRelativeError, snap.energy.relativeResidual);
    }
    return {
      ...model,
      snapshots,
      maxBalanceError,
      maxAngularMomentumRelativeError,
      maxEnergyRelativeError,
      maxCouplingIterations,
    };
  } finally {
    freeBuffer(exports, outPtr, outLen);
    freeBuffer(exports, paramsPtr, paramsLen);
  }
}

function buildCheckpointDirect(
  model: {
    cells: number;
    radiusM: number;
    gasK: number;
    lightFraction: number;
    cutFraction: number;
    speciesMassKg: number[];
    mechanics: Pick<RotorResult['mechanics'], 'ii' | 'nn' | 'gamma' | 'drag' | 'torque'>;
    thermalGas?: { number: number; lengthM: number };
  },
  timeS: number,
  lightMass: number[],
  heavyMass: number[],
  li: number,
  ln: number,
  ledger: FuelLedger,
): FuelTransportCheckpoint {
  const cells = model.cells;
  const x = model.lightFraction;
  const [ml, mh] = model.speciesMassKg;
  const { ii, nn } = model.mechanics;
  const w = (x * ml) / (x * ml + (1 - x) * mh);
  let mlMom = 0;
  let mhMom = 0;
  let sumL = 0;
  let sumH = 0;
  let minMass = Infinity;
  for (let i = 0; i < cells; i++) {
    const l = lightMass[i];
    const h = heavyMass[i];
    const y = (i + 0.5) / cells;
    mlMom += l * y;
    mhMom += h * y;
    sumL += l;
    sumH += h;
    if (l < minMass) minMass = l;
    if (h < minMass) minMass = h;
  }
  const neutralInertiaKgM2 = 2 * nn * (w * mlMom + (1 - w) * mhMom);
  const ionRadS = li / ii;
  const neutralRadS = ln / neutralInertiaKgM2;
  const neutralInertiaRatio = neutralInertiaKgM2 / nn;
  const angularResidual = li + ln - ledger.driveImpulseKgM2S + ledger.dragImpulseKgM2S;
  const angularScale =
    Math.abs(li) +
    Math.abs(ln) +
    Math.abs(ledger.driveImpulseKgM2S) +
    Math.abs(ledger.dragImpulseKgM2S);
  const kineticJ = 0.5 * (li * ionRadS + ln * neutralRadS);
  const {
    driveWorkJ,
    slipDissipationJ,
    dragDissipationJ,
    redistributionWorkJ,
    numericalDissipationJ,
  } = ledger;
  const residualJ =
    kineticJ -
    driveWorkJ +
    slipDissipationJ +
    dragDissipationJ +
    redistributionWorkJ +
    numericalDissipationJ;
  const energyScale =
    kineticJ +
    Math.abs(driveWorkJ) +
    slipDissipationJ +
    dragDissipationJ +
    Math.abs(redistributionWorkJ) +
    numericalDissipationJ;
  let freeEnergyJ: number | null = null;
  if (!model.thermalGas) {
    const meanMass = x * ml + (1 - x) * mh;
    const neutralNumber = (2 * nn) / (meanMass * model.radiusM ** 2);
    let entL = 0;
    let entH = 0;
    for (let i = 0; i < cells; i++) {
      if (lightMass[i] > 0) entL += lightMass[i] * Math.log(lightMass[i] * cells);
      if (heavyMass[i] > 0) entH += heavyMass[i] * Math.log(heavyMass[i] * cells);
    }
    freeEnergyJ = kineticJ + neutralNumber * K * model.gasK * (x * entL + (1 - x) * entH);
  }
  return {
    timeS,
    ionRadS,
    neutralRadS,
    neutralInertiaRatio,
    neutralInertiaKgM2,
    ionAngularMomentumKgM2S: li,
    neutralAngularMomentumKgM2S: ln,
    ionPhaseRad: ledger.ionPhaseRad,
    neutralPhaseRad: ledger.neutralPhaseRad,
    angularMomentum: {
      driveImpulseKgM2S: ledger.driveImpulseKgM2S,
      dragImpulseKgM2S: ledger.dragImpulseKgM2S,
      residualKgM2S: angularResidual,
      relativeResidual: relativeError(angularResidual, angularScale),
    },
    energy: {
      kineticJ,
      driveWorkJ,
      slipDissipationJ,
      dragDissipationJ,
      redistributionWorkJ,
      numericalDissipationJ,
      residualJ,
      relativeResidual: relativeError(residualJ, energyScale),
      freeEnergyJ,
    },
    lightMass,
    heavyMass,
    collection: fuelTransportCollection(lightMass, heavyMass, x, model.cutFraction),
    balances: { light: sumL, heavy: sumH, minimumMass: minMass, boundaryFlux: 0 },
  };
}

function expandCheckpointToSnapshot(
  checkpoint: FuelTransportCheckpoint,
  cells: number,
  radiusM: number,
  lightFraction: number,
): FuelTransportSnapshot {
  const { lightMass, heavyMass } = checkpoint;
  const lightCDF: number[] = [0];
  const heavyCDF: number[] = [0];
  for (let i = 0; i < cells; i++) {
    lightCDF.push(lightCDF[i] + lightMass[i]);
    heavyCDF.push(heavyCDF[i] + heavyMass[i]);
  }
  const x = lightFraction;
  const profiles = Array.from({ length: 81 }, (_, i) => {
    const r = i / 80;
    const cell = Math.min(cells - 1, Math.floor(r * r * cells));
    const lightDensityRatio = lightMass[cell] * cells;
    const heavyDensityRatio = heavyMass[cell] * cells;
    const total = x * lightDensityRatio + (1 - x) * heavyDensityRatio;
    return {
      radiusM: r * radiusM,
      lightDensityRatio,
      heavyDensityRatio,
      lightFraction: ratio(x * lightDensityRatio, total),
    };
  });
  return { ...checkpoint, lightCDF, heavyCDF, profiles };
}

function buildLinerStateFromTemps(
  grid: FuelLinerGrid,
  cellEnergyJ: number[],
  temperatureK: number[],
  totalMassKg: number,
): FuelLinerState {
  const nw = grid.massesKg.length;
  let weightedT = 0;
  let energyJ = 0;
  let minK = Infinity;
  let maxK = -Infinity;
  for (let i = 0; i < nw; i++) {
    const t = temperatureK[i];
    weightedT += t * grid.massesKg[i];
    energyJ += cellEnergyJ[i];
    if (t < minK) minK = t;
    if (t > maxK) maxK = t;
  }
  return {
    cellEnergyJ,
    temperatureK,
    radiusM: [...grid.radiusCentersM],
    meanK: weightedT / totalMassKg,
    innerK: temperatureK[0],
    outerK: temperatureK[nw - 1],
    energyJ,
    minK,
    maxK,
  };
}

/** Drop-in Rust/WASM accelerator for `simulateFuelOperation` across all 4 thermal modes. */
export function rustSimulateFuelOperation(
  exports: FuelTransportExports,
  rotor: RotorResult,
  operation: FuelOperation,
  options: FuelTransportOptions = {},
  resume?: FuelResume,
): FuelTransportResult {
  const c = rotor.config;
  validateFuelOperation(operation, c.durationS);
  const thermal = { ...DEFAULT_FUEL_THERMAL, ...operation.thermal };
  if (thermal.enabled && c.pair === 'molecular') {
    throw new RangeError(
      'Evolving thermal model supports atomic pairs only; D₂ internal modes are not modeled.',
    );
  }
  if (thermal.enabled && c.linerK <= 0) {
    throw new RangeError('Thermal liner temperature must be positive.');
  }
  const accuracy = thermal.gas?.accuracy;
  const model = simulateFuelTransport(
    { ...rotor, config: { ...c, durationS: 0 } },
    accuracy ? { ...options, cells: options.cells ?? 256 } : options,
  );
  if (accuracy) {
    model.timeControl = {
      method: 'BE step doubling',
      ...accuracy,
      startTimeS: 0,
      acceptedPairs: 0,
      rejectedSteps: 0,
      maxErrorRatio: 0,
    };
  }
  const liner =
    thermal.enabled && thermal.spatial
      ? createFuelLiner({ radiusM: c.radiusM, lengthM: c.lengthM, ...thermal.spatial })
      : undefined;
  if (liner) model.thermalLiner = liner;
  model.durationS = c.durationS;
  const { durationS: _duration, currentA: _current, ...setup } = c;
  model.operation = {
    schemaVersion: 1,
    events: structuredClone(operation.events),
    thermal: { ...thermal },
    setup,
    initialCurrentA: c.currentA,
  };
  model.assumptions = [
    ...model.assumptions.filter((s) => !thermal.enabled || !s.startsWith('Isothermal independent')),
    'Current switches preserve inventories and angular momenta. Setup, B, ion inertia, friction, drag frequency, conductivity and D stay fixed. A change to an earlier current event starts a new branch of the recorded experiment.',
    'Playback keeps each accepted integration time. Between these times, it interpolates inventories, momenta and energy balances. This first-order approximation cannot show physics faster than the integration step. Legacy histories use conservative global resolution bounds when earlier diagnostics are not available.',
    'Each operation mode uses rotor-relaxation substeps at startup, resumed starts and current switches. Nominal intervals limit the slower transport steps. Refinement is necessary.',
    ...(thermal.enabled
      ? [
          liner
            ? 'Lumped monatomic neutral gas exchanges heat with a radial tungsten liner of fixed reference mass and geometry. Solid properties use NIST enthalpy and Tolias conductivity from 300–1900 K. Gas and coolant film conductances include half-cell solid resistance. Wall drag heats the innermost cell; slip, Ohmic and signed redistribution work change gas energy. The model does not calculate axial heat flow, radiation, thermal expansion or discharge ion/electron temperatures. Deposition and film coefficients are assumptions, not device calibration.'
            : 'Two uniform-temperature reservoirs use monatomic neutral Cv=3NkB/2 and specified liner heat capacity and conductances. Ohmic heat, slip heat and signed redistribution work change gas energy. Wall drag heats the liner. The model does not calculate electron/ion temperature, ionization or temperature-dependent transport coefficients. Heat deposition is an assumption, not a calibrated result.',
          'Fixed particle inventory: mean neutral pressure equals initial pressure × T/Tinitial. Numerical mechanical dissipation is a separate balance entry, not physical heat. Implicit endpoint temperature changes centrifugal transport. The model does not predict optical emission.',
        ]
      : []),
  ];

  const m = rotor.mechanics;
  const n = model.cells;
  const number = (c.pressurePa * Math.PI * c.radiusM ** 2 * c.lengthM) / (K * c.gasK);
  const capacity = 1.5 * number * K;
  if (thermal.gas) {
    model.thermalGas = { number, lengthM: c.lengthM };
    model.assumptions = model.assumptions.filter(
      (s) => !s.startsWith('Lumped monatomic') && !s.startsWith('Fixed particle inventory:'),
    );
    model.assumptions.push(
      'The spatial gas model uses an overdamped ideal-monatomic mixture with one local temperature, pressure-driven SG species flow, enthalpy transport and Fourier heat conduction. It does not calculate radial inertia, acoustics, Maxwell–Stefan diffusion, Soret/Dufour effects, chemistry or local azimuthal momentum. D, conductivity, friction and interface film conductance are specified inputs, not calibrated values. The rotating-vessel calculation does not use the uniform-pressure v57 material-shell model.',
      'Accepted species transfers change neutral inertia and carry species enthalpy. Adjacent gas cells share centrifugal work, which equals the signed rotor redistribution work without duplication. Endpoint particle inventory sets slip and Ohmic heat deposition; drag heats the innermost tungsten cell. Physical heat does not include backward-Euler numerical dissipation. Spatial gas uses quadratic base times and extra rotor-timescale steps at startup, resumed starts and current switches. Playback keeps each accepted step; refinement remains necessary, and nonuniform temperature has no isothermal free-energy proxy.',
    );
  }
  if (accuracy) {
    model.assumptions.push(
      'Timestep control compares one backward-Euler step with two half steps. It accepts the conservative half-step path and keeps both times. Error estimates use heating-relative gas/solid temperature, spin, phase, species CDF and energy balances. These estimates control time only. Spatial and global accuracy make independent refinement necessary. Counters start at startTimeS and do not include an earlier history.',
    );
  }

  let linerEnergy = liner ? initialFuelLinerEnergy(liner, c.linerK) : undefined;
  let gasEnergy = thermal.gas ? Array<number>(n).fill((capacity * c.gasK) / n) : undefined;
  const initialGas = c.gasK;
  const initialWall = c.linerK;
  const initialEnergy =
    capacity * initialGas + (linerEnergy ? sum(linerEnergy) : thermal.wallCapacityJK * initialWall);
  const linerTotalMassKg = liner ? sum(liner.massesKg) : 0;

  let state: FuelCoupledState = {
    lightMass: Array<number>(n).fill(1 / n),
    heavyMass: Array<number>(n).fill(1 / n),
    ionAngularMomentumKgM2S: 0,
    neutralAngularMomentumKgM2S: 0,
  };
  const ledger: FuelLedger = {
    driveWorkJ: 0,
    slipDissipationJ: 0,
    dragDissipationJ: 0,
    redistributionWorkJ: 0,
    numericalDissipationJ: 0,
    driveImpulseKgM2S: 0,
    dragImpulseKgM2S: 0,
    ionPhaseRad: 0,
    neutralPhaseRad: 0,
  };
  let gasK = initialGas;
  let wallK = initialWall;
  let ohmicEnergyJ = 0;
  let coolingEnergyJ = 0;
  let start = 0;
  const events = operation.events;
  const snapshots: FuelTransportSnapshot[] = [];
  const checkpoints: FuelTransportCheckpoint[] = [];

  function validateResolution(maxCellExponent: number, maxCouplingIterations: number) {
    if (
      !Number.isFinite(maxCellExponent) ||
      maxCellExponent < 0 ||
      !Number.isSafeInteger(maxCouplingIterations) ||
      maxCouplingIterations < 0
    ) {
      throw new RangeError('Continuation needs finite nonnegative resolution diagnostics.');
    }
  }
  function validateState(s: FuelTransportCheckpoint) {
    for (const mass of [s.lightMass, s.heavyMass]) {
      if (
        !Array.isArray(mass) ||
        mass.length !== n ||
        mass.some((v) => !Number.isFinite(v) || v < 0) ||
        Math.abs(sum(mass) - 1) > 2e-8
      ) {
        throw new RangeError(
          'Continuation needs positive, normalized species inventories on the accepted grid.',
        );
      }
    }
    const values = [
      s.timeS,
      s.ionAngularMomentumKgM2S,
      s.neutralAngularMomentumKgM2S,
      s.ionPhaseRad,
      s.neutralPhaseRad,
      s.energy?.driveWorkJ,
      s.energy?.slipDissipationJ,
      s.energy?.dragDissipationJ,
      s.energy?.redistributionWorkJ,
      s.energy?.numericalDissipationJ,
      s.angularMomentum?.driveImpulseKgM2S,
      s.angularMomentum?.dragImpulseKgM2S,
    ];
    if (values.some((v) => !Number.isFinite(v))) {
      throw new RangeError('Continuation needs finite momenta, phases and energy/impulse ledgers.');
    }
    if (s.resolution)
      validateResolution(s.resolution.maxCellExponent, s.resolution.maxCouplingIterations);
    if (
      thermal.enabled &&
      (!s.thermal ||
        [
          s.thermal.gasK,
          s.thermal.linerK,
          s.thermal.pressurePa,
          s.thermal.gasEnergyJ,
          s.thermal.linerEnergyJ,
          s.thermal.ohmicEnergyJ,
          s.thermal.coolingEnergyJ,
          s.thermal.residualJ,
          s.thermal.relativeResidual,
        ].some((v) => !Number.isFinite(v)) ||
        s.thermal.gasK <= 0 ||
        s.thermal.linerK <= 0)
    ) {
      throw new RangeError('Continuation needs a finite positive thermal state.');
    }
    if (liner) {
      const accepted = s.thermal?.spatial;
      if (!accepted)
        throw new RangeError('Spatial continuation needs accepted liner cell enthalpies.');
      const canonical = fuelLinerState(liner, accepted.cellEnergyJ);
      if (
        (['temperatureK', 'radiusM'] as const).some(
          (key) =>
            !Array.isArray(accepted[key]) ||
            accepted[key].length !== canonical[key].length ||
            accepted[key].some(
              (t, i) =>
                !Number.isFinite(t) ||
                Math.abs(t - canonical[key][i]) > 1e-10 * Math.max(1, Math.abs(canonical[key][i])),
            ),
        ) ||
        (['meanK', 'innerK', 'outerK', 'minK', 'maxK', 'energyJ'] as const).some(
          (key) =>
            !Number.isFinite(accepted[key]) ||
            Math.abs(accepted[key] - canonical[key]) >
              1e-10 * Math.max(1, Math.abs(canonical[key])),
        ) ||
        Math.abs(s.thermal!.linerEnergyJ - canonical.energyJ) >
          1e-8 * Math.max(1, Math.abs(canonical.energyJ)) ||
        Math.abs(s.thermal!.linerK - canonical.meanK) > 1e-7
      ) {
        throw new RangeError(
          'Spatial continuation temperatures must match conserved cell enthalpies.',
        );
      }
    }
    if (model.thermalGas) {
      const accepted = s.thermal?.gas;
      if (!accepted) throw new RangeError('Spatial gas continuation needs accepted cell energies.');
      const canonical = fuelGasState(s.lightMass, s.heavyMass, accepted.cellEnergyJ, {
        ...model.thermalGas,
        radiusM: c.radiusM,
        lightFraction: c.lightFraction,
      });
      const close = (a: number, b: number) =>
        Number.isFinite(a) &&
        Math.abs(a - b) <=
          256 * Number.EPSILON * Math.max(Number.MIN_VALUE, Math.abs(a), Math.abs(b));
      if (
        (['temperatureK', 'pressurePa', 'radiusM', 'cellEnergyJ'] as const).some(
          (key) =>
            !Array.isArray(accepted[key]) ||
            accepted[key].length !== n ||
            accepted[key].some((v, i) => !close(v, canonical[key][i])),
        ) ||
        (['meanK', 'minK', 'maxK', 'energyJ'] as const).some(
          (key) => !close(accepted[key], canonical[key]),
        ) ||
        !Array.isArray(accepted.speciesEnergyJ) ||
        accepted.speciesEnergyJ.length !== 2 ||
        accepted.speciesEnergyJ.some(
          (row, species) =>
            !Array.isArray(row) ||
            row.length !== n ||
            row.some((v, i) => !close(v, canonical.speciesEnergyJ[species][i])),
        ) ||
        !close(s.thermal!.gasK, canonical.meanK) ||
        !close(s.thermal!.gasEnergyJ, canonical.energyJ) ||
        !close(s.thermal!.pressurePa, (c.pressurePa * canonical.meanK) / initialGas)
      ) {
        throw new RangeError(
          'Spatial gas continuation fields must match conserved species inventories and cell energies.',
        );
      }
    }
  }

  if (resume) {
    const previous = resume.transport;
    if (accuracy && previous.steps !== model.steps) {
      throw new RangeError('Adaptive continuation needs the same nominal time grid.');
    }
    if (
      model.thermalGas &&
      JSON.stringify(previous.thermalGas) !== JSON.stringify(model.thermalGas)
    ) {
      throw new RangeError(
        'Spatial gas continuation needs the same particle inventory and geometry.',
      );
    }
    if (
      liner &&
      (!previous.thermalLiner || JSON.stringify(previous.thermalLiner) !== JSON.stringify(liner))
    ) {
      throw new RangeError(
        'Spatial continuation needs the same accepted liner grid and material masses.',
      );
    }
    if (
      !Number.isFinite(resume.timeS) ||
      resume.timeS < 0 ||
      resume.timeS > previous.durationS ||
      resume.timeS > c.durationS ||
      previous.cells !== n ||
      (['radiusM', 'gasK', 'lightFraction', 'cutFraction', 'diffusivityM2S'] as const).some(
        (key) => previous[key] !== model[key],
      ) ||
      JSON.stringify(previous.speciesMassKg) !== JSON.stringify(model.speciesMassKg) ||
      JSON.stringify(previous.mechanics) !== JSON.stringify(model.mechanics) ||
      JSON.stringify(previous.operation?.thermal) !== JSON.stringify(model.operation.thermal) ||
      previous.operation?.initialCurrentA !== c.currentA ||
      !previous.operation?.setup ||
      Object.keys(setup).some(
        (key) =>
          (previous.operation!.setup as Record<string, unknown>)[key] !==
          setup[key as keyof typeof setup],
      )
    ) {
      throw new RangeError('Continuation must use the same apparatus and thermal setup.');
    }
    const prefix = events.filter((e) => e.timeS < resume.timeS);
    const oldPrefix = previous.operation.events.filter((e) => e.timeS < resume.timeS);
    if (
      prefix.length !== oldPrefix.length ||
      prefix.some((e, i) => e.timeS !== oldPrefix[i].timeS || e.currentA !== oldPrefix[i].currentA)
    ) {
      throw new RangeError('Continuation cannot rewrite earlier current events.');
    }
    for (const p of [...previous.snapshots, ...(previous.checkpoints ?? [])]) {
      if (p.timeS <= resume.timeS) validateState(p);
    }
    const s = sampleFuelTransport(previous, resume.timeS);
    validateState(s);
    start = s.timeS;
    state = {
      lightMass: [...s.lightMass],
      heavyMass: [...s.heavyMass],
      ionAngularMomentumKgM2S: s.ionAngularMomentumKgM2S,
      neutralAngularMomentumKgM2S: s.neutralAngularMomentumKgM2S,
    };
    Object.assign(ledger, {
      driveWorkJ: s.energy.driveWorkJ,
      slipDissipationJ: s.energy.slipDissipationJ,
      dragDissipationJ: s.energy.dragDissipationJ,
      redistributionWorkJ: s.energy.redistributionWorkJ,
      numericalDissipationJ: s.energy.numericalDissipationJ,
      driveImpulseKgM2S: s.angularMomentum.driveImpulseKgM2S,
      dragImpulseKgM2S: s.angularMomentum.dragImpulseKgM2S,
      ionPhaseRad: s.ionPhaseRad,
      neutralPhaseRad: s.neutralPhaseRad,
    });
    if (thermal.enabled) {
      if (!s.thermal) throw new RangeError('Continuation is missing thermal state.');
      gasK = s.thermal.gasK;
      wallK = s.thermal.linerK;
      ohmicEnergyJ = s.thermal.ohmicEnergyJ;
      coolingEnergyJ = s.thermal.coolingEnergyJ;
    }
    if (liner) linerEnergy = [...s.thermal!.spatial!.cellEnergyJ];
    if (thermal.gas) gasEnergy = [...s.thermal!.gas!.cellEnergyJ];
    snapshots.push(...structuredClone(previous.snapshots.filter((p) => p.timeS < start)));
    for (const p of structuredClone(
      (previous.checkpoints ?? previous.snapshots).filter((p) => p.timeS < start),
    )) {
      if (!('profiles' in p)) {
        checkpoints.push(p);
      } else {
        const {
          profiles: _profiles,
          lightCDF: _lightCDF,
          heavyCDF: _heavyCDF,
          ...checkpoint
        } = p as FuelTransportSnapshot;
        checkpoints.push(checkpoint);
      }
    }
    model.maxCellExponent = s.resolution?.maxCellExponent ?? previous.maxCellExponent;
    model.maxCouplingIterations =
      s.resolution?.maxCouplingIterations ?? previous.maxCouplingIterations;
    validateResolution(model.maxCellExponent, model.maxCouplingIterations);
    if (model.timeControl) model.timeControl.startTimeS = start;
  }

  const thermalMode = !thermal.enabled ? 0 : !liner ? 1 : !thermal.gas ? 2 : 3;
  const nw = liner ? liner.massesKg.length : 0;
  const paramsLen = 31;
  const eventsLen = events.length * 2;
  const initLen = 18 + 2 * n + (liner ? nw : 0) + (thermal.gas ? n : 0);
  const metaLen = 8;

  let paramsPtr = 0;
  let eventsPtr = 0;
  let initPtr = 0;
  let metaPtr = 0;
  let slotPtr = 0;
  let resultPtr = 0;
  let resultLen = 0;

  try {
    paramsPtr = allocBuffer(exports, paramsLen);
    eventsPtr = eventsLen > 0 ? allocBuffer(exports, eventsLen) : 0;
    initPtr = allocBuffer(exports, initLen);
    metaPtr = allocBuffer(exports, metaLen);
    slotPtr = allocBuffer(exports, 1); // 8 bytes = two u32 out-slots (ptr, len)

    new Float64Array(exports.memory.buffer, paramsPtr, paramsLen).set([
      n,
      model.steps,
      c.durationS,
      c.radiusM,
      c.lengthM,
      c.magneticT,
      c.driveInnerFraction,
      c.conductivitySm,
      initialGas,
      initialWall,
      c.pressurePa,
      c.lightFraction,
      c.radialDiffusivityM2S,
      model.speciesMassKg[0],
      model.speciesMassKg[1],
      m.ii,
      m.nn,
      m.gamma,
      m.drag,
      c.currentA,
      thermalMode,
      thermal.wallCapacityJK,
      thermal.gasWallWK,
      thermal.coolingWK,
      thermal.coolantK,
      thermal.spatial?.thicknessM ?? 0,
      nw,
      thermal.gas?.conductivityWMK ?? 0,
      accuracy ? 1 : 0,
      accuracy?.relativeTolerance ?? 0,
      accuracy?.temperatureToleranceK ?? 0,
    ]);

    if (eventsLen > 0) {
      const evView = new Float64Array(exports.memory.buffer, eventsPtr, eventsLen);
      for (let i = 0; i < events.length; i++) {
        evView[2 * i] = events[i].timeS;
        evView[2 * i + 1] = events[i].currentA;
      }
    }

    const initView = new Float64Array(exports.memory.buffer, initPtr, initLen);
    initView.set([
      start,
      model.maxCellExponent,
      model.maxCouplingIterations,
      state.ionAngularMomentumKgM2S,
      state.neutralAngularMomentumKgM2S,
      ledger.driveImpulseKgM2S,
      ledger.dragImpulseKgM2S,
      ledger.ionPhaseRad,
      ledger.neutralPhaseRad,
      ledger.driveWorkJ,
      ledger.slipDissipationJ,
      ledger.dragDissipationJ,
      ledger.redistributionWorkJ,
      ledger.numericalDissipationJ,
      gasK,
      wallK,
      ohmicEnergyJ,
      coolingEnergyJ,
    ]);
    let off = 18;
    initView.set(state.lightMass, off);
    off += n;
    initView.set(state.heavyMass, off);
    off += n;
    if (liner && linerEnergy) {
      initView.set(linerEnergy, off);
      off += nw;
    }
    if (thermal.gas && gasEnergy) {
      initView.set(gasEnergy, off);
    }

    const code = exports.fuel_transport_simulate_operation(
      paramsPtr,
      paramsLen,
      eventsPtr,
      eventsLen,
      initPtr,
      initLen,
      metaPtr,
      metaLen,
      slotPtr,
      slotPtr + 4,
    );
    // Always read the returned pointer/length after call so finally can free on any path
    const slotView = new Uint32Array(exports.memory.buffer, slotPtr, 2);
    resultPtr = slotView[0];
    resultLen = slotView[1];
    if (code !== 0) throwForCode(code);

    const metaView = new Float64Array(exports.memory.buffer, metaPtr, metaLen);
    const checkpointCount = Math.round(metaView[0]);
    const recordLen = Math.round(metaView[1]);
    model.maxCellExponent = metaView[2];
    model.maxCouplingIterations = Math.round(metaView[3]);
    if (model.timeControl) {
      model.timeControl.acceptedPairs = Math.round(metaView[4]);
      model.timeControl.rejectedSteps = Math.round(metaView[5]);
      model.timeControl.maxErrorRatio = metaView[6];
    }

    const records =
      resultPtr !== 0 && resultLen > 0
        ? new Float64Array(exports.memory.buffer, resultPtr, resultLen)
        : new Float64Array(0);

    for (let idx = 0; idx < checkpointCount; idx++) {
      const base = idx * recordLen;
      const timeS = records[base];
      const saveSnapshot = records[base + 1] !== 0;
      const currentA = records[base + 2];
      const resMaxExp = records[base + 3];
      const resMaxIter = Math.round(records[base + 4]);
      const li = records[base + 5];
      const ln = records[base + 6];
      const recLedger: FuelLedger = {
        driveImpulseKgM2S: records[base + 7],
        dragImpulseKgM2S: records[base + 8],
        ionPhaseRad: records[base + 9],
        neutralPhaseRad: records[base + 10],
        driveWorkJ: records[base + 11],
        slipDissipationJ: records[base + 12],
        dragDissipationJ: records[base + 13],
        redistributionWorkJ: records[base + 14],
        numericalDissipationJ: records[base + 15],
      };
      const recGasK = records[base + 16];
      const recWallK = records[base + 17];
      const recOhmicJ = records[base + 18];
      const recCoolingJ = records[base + 19];

      let pos = base + 20;
      const lightMass = Array.from(records.subarray(pos, pos + n));
      pos += n;
      const heavyMass = Array.from(records.subarray(pos, pos + n));
      pos += n;

      let spatialLiner: FuelLinerState | undefined;
      if (liner) {
        const cellEnergyJ = Array.from(records.subarray(pos, pos + nw));
        pos += nw;
        const tempK = Array.from(records.subarray(pos, pos + nw));
        pos += nw;
        spatialLiner = buildLinerStateFromTemps(liner, cellEnergyJ, tempK, linerTotalMassKg);
      }

      let spatialGas: ReturnType<typeof fuelGasState> | undefined;
      if (model.thermalGas) {
        const gasCellEnergyJ = Array.from(records.subarray(pos, pos + n));
        spatialGas = fuelGasState(lightMass, heavyMass, gasCellEnergyJ, {
          ...model.thermalGas,
          radiusM: c.radiusM,
          lightFraction: c.lightFraction,
        });
      }

      const checkpoint = buildCheckpointDirect(
        {
          cells: n,
          radiusM: model.radiusM,
          gasK: recGasK,
          lightFraction: model.lightFraction,
          cutFraction: model.cutFraction,
          speciesMassKg: model.speciesMassKg,
          mechanics: model.mechanics,
          thermalGas: model.thermalGas,
        },
        timeS,
        lightMass,
        heavyMass,
        li,
        ln,
        recLedger,
      );
      checkpoint.currentA = currentA;
      checkpoint.resolution = { maxCellExponent: resMaxExp, maxCouplingIterations: resMaxIter };

      if (thermal.enabled) {
        const gasEnergyJ = spatialGas?.energyJ ?? capacity * recGasK;
        const linerEnergyJ = spatialLiner?.energyJ ?? thermal.wallCapacityJK * recWallK;
        const residualJ =
          checkpoint.energy.kineticJ +
          gasEnergyJ +
          linerEnergyJ -
          initialEnergy -
          recLedger.driveWorkJ -
          recOhmicJ +
          recCoolingJ +
          recLedger.numericalDissipationJ;
        const scale =
          initialEnergy +
          Math.abs(recLedger.driveWorkJ) +
          recOhmicJ +
          Math.abs(recCoolingJ) +
          checkpoint.energy.kineticJ;
        const thermalState: FuelThermalState = {
          gasK: recGasK,
          linerK: recWallK,
          pressurePa: spatialGas
            ? sum(spatialGas.pressurePa) / n
            : (c.pressurePa * recGasK) / initialGas,
          gasEnergyJ,
          linerEnergyJ,
          ohmicEnergyJ: recOhmicJ,
          coolingEnergyJ: recCoolingJ,
          residualJ,
          relativeResidual: Math.abs(residualJ) / scale,
        };
        if (spatialLiner) thermalState.spatial = spatialLiner;
        if (spatialGas) thermalState.gas = spatialGas;
        if (thermalState.relativeResidual > 2e-8) {
          throw new RangeError('Thermal energy budget failed; refine the time step.');
        }
        checkpoint.thermal = thermalState;
      }

      checkpoints.push(checkpoint);
      if (saveSnapshot) {
        snapshots.push(
          expandCheckpointToSnapshot(checkpoint, n, model.radiusM, model.lightFraction),
        );
      }
    }

    model.snapshots = snapshots;
    model.checkpoints = checkpoints;
    model.maxBalanceError = 0;
    model.maxAngularMomentumRelativeError = 0;
    model.maxEnergyRelativeError = 0;
    for (const s of checkpoints) {
      model.maxBalanceError = Math.max(
        model.maxBalanceError,
        Math.abs(s.balances.light - 1),
        Math.abs(s.balances.heavy - 1),
      );
      model.maxAngularMomentumRelativeError = Math.max(
        model.maxAngularMomentumRelativeError,
        s.angularMomentum.relativeResidual,
      );
      model.maxEnergyRelativeError = Math.max(
        model.maxEnergyRelativeError,
        s.energy.relativeResidual,
      );
    }
    if (
      [
        model.maxBalanceError,
        model.maxAngularMomentumRelativeError,
        model.maxEnergyRelativeError,
      ].some((v) => !Number.isFinite(v) || v > 2e-8)
    ) {
      throw new RangeError('Operating history failed inventory or mechanical conservation.');
    }
    return model;
  } finally {
    freeBuffer(exports, resultPtr, resultLen);
    freeBuffer(exports, slotPtr, 1);
    freeBuffer(exports, metaPtr, metaLen);
    freeBuffer(exports, initPtr, initLen);
    freeBuffer(exports, eventsPtr, eventsLen);
    freeBuffer(exports, paramsPtr, paramsLen);
  }
}

/** Create a reusable handle wrapping loaded WASM fuel-transport exports. */
export function createRustFuelTransportKernel(
  exports: FuelTransportExports,
): RustFuelTransportKernel {
  return {
    advanceRadialMass: (mass, beta, diffusionRateS, dtS) =>
      rustAdvanceFuelRadialMass(exports, mass, beta, diffusionRateS, dtS),
    advanceCoupledStep: (model, state, dtS) =>
      rustAdvanceFuelCoupledStep(exports, model, state, dtS),
    advanceLiner: (grid, oldCellEnergyJ, gasK, dragEnergyJ, dtS, boundary) =>
      rustAdvanceFuelLiner(exports, grid, oldCellEnergyJ, gasK, dragEnergyJ, dtS, boundary),
    simulateTransport: (result, options) => rustSimulateFuelTransport(exports, result, options),
    simulateOperation: (rotor, operation, options, resume) =>
      rustSimulateFuelOperation(exports, rotor, operation, options, resume),
  };
}

/** Optional conceptual argon lab cell. Reuses the coupled spatial kernel;
 * it is neither the Wijnakker apparatus nor a Marathon performance model. */
import {
  createFuelSpatialStepper,
  type FuelSpatialSetup,
  type FuelSpatialState,
} from './fuel-spatial-operation.js';
import { createFuelLiner, initialFuelLinerEnergy, fuelLinerState } from './fuel-thermal.js';
import { fuelGasState } from './fuel-gas.js';

const K = 1.380649e-23,
  ARGON_KG = 39.948 * 1.66053906892e-27,
  R = 0.01,
  L = 0.1;
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
export interface FuelSpatialExperimentConfig {
  contactVoltageV: number;
  magneticT: number;
  numberDensityM3: number;
  temperatureK: number;
  durationS: number;
  radialCells: number;
  axialCells: number;
  steps: number;
  driveFraction: number;
  axialSpacingPower: number;
  currentRelativeTolerance: number;
}
export const DEFAULT_SPATIAL_EXPERIMENT: Readonly<FuelSpatialExperimentConfig> = {
  contactVoltageV: 1,
  magneticT: 0.5,
  numberDensityM3: 1e19 / (Math.PI * R ** 2 * L),
  temperatureK: 1000,
  durationS: 1e-6,
  radialCells: 4,
  axialCells: 4,
  steps: 16,
  driveFraction: 1,
  axialSpacingPower: 1,
  currentRelativeTolerance: 1e-11,
};
export function validateFuelSpatialExperiment(input: unknown): FuelSpatialExperimentConfig {
  if (input === null || typeof input !== 'object' || Array.isArray(input))
    throw new RangeError('Spatial experiment config must be an object.');
  const record = input as Record<string, unknown>;
  if (Object.keys(record).some((k) => !Object.hasOwn(DEFAULT_SPATIAL_EXPERIMENT, k)))
    throw new RangeError('Unknown spatial experiment setting.');
  const c = { ...DEFAULT_SPATIAL_EXPERIMENT, ...record };
  if (Object.values(c).some((v) => typeof v !== 'number' || !Number.isFinite(v)))
    throw new RangeError('Spatial experiment settings must be finite numbers.');
  if (
    Math.abs(c.contactVoltageV) > 10 ||
    c.magneticT < 0 ||
    c.magneticT > 1 ||
    c.numberDensityM3 < 1e18 ||
    c.numberDensityM3 > 1e24 ||
    c.temperatureK < 300 ||
    c.temperatureK > 1800 ||
    c.durationS < 0 ||
    c.durationS > 1e-5
  )
    throw new RangeError(
      'Spatial lab cell requires |V|≤10V, B=0–1T, density=1e18–1e24m⁻³, initial T=300–1800K and duration≤10µs.',
    );
  if (
    ![4, 8, 16, 32].includes(c.radialCells) ||
    ![2, 4, 8, 16, 32, 64, 128].includes(c.axialCells) ||
    ![16, 32, 64, 128, 256].includes(c.steps) ||
    ![0, 0.5, 1].includes(c.driveFraction)
  )
    throw new RangeError(
      'Spatial lab cell requires nr=4/8/16/32, nz=2/4/8/16/32/64/128, 16/32/64/128/256 steps and drive fraction=0/0.5/1.',
    );
  if (![1, 2].includes(c.axialSpacingPower))
    throw new RangeError('Spatial lab cell axial spacing power must be 1 or 2.');
  if (c.currentRelativeTolerance < 4 * Number.EPSILON || c.currentRelativeTolerance > 1e-11)
    throw new RangeError(
      'Spatial lab cell current relative tolerance must be between 4 epsilon and 1e-11.',
    );
  return c;
}
export interface FuelSpatialExperimentSnapshot {
  timeS: number;
  contactVoltageV: number;
  radiusM: number[];
  omegaRadS: number[];
  temperatureK: number[];
  densityKgM3: number[];
  lightMass: number[];
  heavyMass: number[];
  electrodeCurrentA: number;
  electricalPowerW: number;
  kineticJ: number;
  gasEnergyJ: number;
  linerEnergyJ: number;
  angularMomentumKgM2S: number;
  gasCellEnergyJ: number[];
  linerCellEnergyJ: number[];
  linerTemperatureK: number[];
  linerCellEnergyCorrectionJ?: number[];
  intervalGasWallHeatJ: number;
  jouleByGasCellW: number[];
  torqueByGasCellNm: number[];
  joulePowerW: number;
  mechanicalPowerW: number;
  stepOmegaMismatchRadS: number;
  stepMechanicalEndpointDefectJ: number;
  thermalRowResidualJ: number;
  electricalEnergyResidualW: number;
  inertiaKgM2: number[];
  intervalElectricalWorkJ: number;
  maxCellCurrentResidualA: number;
}

export function simulateFuelSpatialExperiment(input: Partial<FuelSpatialExperimentConfig> = {}) {
  const config = validateFuelSpatialExperiment(input),
    nr = config.radialCells,
    nz = config.axialCells;
  const number = config.numberDensityM3 * Math.PI * R ** 2 * L,
    volume = (Math.PI * R ** 2 * L) / nr;
  const liner = createFuelLiner({ radiusM: R, lengthM: L, thicknessM: 0.001, cells: 3 });
  const setup = (voltage: number): FuelSpatialSetup => ({
    number,
    lightFraction: 0.5,
    speciesMassKg: [ARGON_KG, ARGON_KG],
    radiusM: R,
    lengthM: L,
    diffusivityM2S: 0.001,
    material: 'argon',
    liner,
    currentRelativeTolerance: config.currentRelativeTolerance,
    boundary: { gasWallWK: 0.1, coolingWK: 0, coolantK: config.temperatureK },
    electrical: {
      radialEdgesM: Array.from({ length: nr + 1 }, (_, i) => R * Math.sqrt(i / nr)),
      // Preserve the original uniform coordinates exactly; power 2 concentrates cells near the upper contact.
      axialEdgesM: Array.from({ length: nz + 1 }, (_, j) =>
        config.axialSpacingPower === 1
          ? (L * j) / nz
          : L * (1 - (1 - j / nz) ** config.axialSpacingPower),
      ),
      sigmaPerpSM: Array<number>(nr * nz).fill(0.01),
      sigmaParallelSM: Array<number>(nr * nz).fill(0.1),
      magneticT: config.magneticT,
      innerVoltageV: Array<number | null>(nz).fill(null),
      outerVoltageV: Array<number>(nz).fill(voltage),
      lowerVoltageV: Array<number | null>(nr).fill(null),
      upperVoltageV: Array.from({ length: nr }, (_, i) => (i < nr / 2 ? 0 : null)),
    },
  });
  const activeSteps = config.steps * config.driveFraction;
  const c = setup(config.contactVoltageV),
    on = createFuelSpatialStepper(c);
  let off: ReturnType<typeof createFuelSpatialStepper> | undefined;
  const stepper = (powered: boolean) =>
    powered ? on : (off ?? (off = createFuelSpatialStepper(setup(0))));
  let state: FuelSpatialState = {
    lightMass: Array<number>(nr).fill(1 / nr),
    heavyMass: Array<number>(nr).fill(1 / nr),
    omegaRadS: Array<number>(nr).fill(0),
    gasEnergyJ: Array<number>(nr).fill((1.5 * K * number * config.temperatureK) / nr),
    linerEnergyJ: initialFuelLinerEnergy(liner, config.temperatureK),
  };
  const initialGasJ = sum(state.gasEnergyJ),
    initialLinerEnergy = [...state.linerEnergyJ];
  const budgets = {
    electricWorkJ: 0,
    driveImpulseKgM2S: 0,
    wallImpulseKgM2S: 0,
    wallWorkJ: 0,
    numericalLossJ: 0,
    coolingEnergyJ: 0,
    energyResidualJ: 0,
    angularResidualKgM2S: 0,
    maxStepEnergyResidualJ: 0,
    maxStepAngularResidualKgM2S: 0,
  };
  type Step = ReturnType<typeof on>;
  const snapshot = (
    timeS: number,
    voltage: number,
    result: Step,
    acceptedStep = result,
  ): FuelSpatialExperimentSnapshot => {
    const gas = fuelGasState(state.lightMass, state.heavyMass, state.gasEnergyJ, c);
    const solid = fuelLinerState(liner, state.linerEnergyJ, state.linerEnergyCorrectionJ);
    const currents = result.electrical.boundaryCurrentsA;
    if (currents.length !== nz + nr / 2)
      throw new RangeError('Spatial lab cell electrode-current topology changed.');
    // The existing solver appends outer contacts j=0..nz-2, then upper disk
    // contacts at j=nz-1, and finally the last outer face. Positive = OUT of gas.
    const electrodeCurrentA = sum(currents.slice(0, nz - 1)) + currents.at(-1)!;
    const jouleByGasCellW = Array<number>(nr).fill(0),
      torqueByGasCellNm = Array<number>(nr).fill(0);
    result.electrical.jouleByCellW.forEach((v, i) => {
      jouleByGasCellW[i % nr] += v;
      torqueByGasCellNm[i % nr] += result.electrical.torqueNm[i];
    });
    const record = {
      timeS,
      contactVoltageV: voltage,
      radiusM: gas.radiusM,
      omegaRadS: [...state.omegaRadS],
      temperatureK: gas.temperatureK,
      densityKgM3: state.lightMass.map(
        (v, i) => (number * ARGON_KG * (v + state.heavyMass[i])) / (2 * volume),
      ),
      lightMass: [...state.lightMass],
      heavyMass: [...state.heavyMass],
      electrodeCurrentA,
      electricalPowerW: result.electrical.electrodePowerW,
      kineticJ: result.momentum.kineticJ,
      angularMomentumKgM2S: result.momentum.angularMomentumKgM2S,
      gasEnergyJ: gas.energyJ,
      linerEnergyJ: solid.energyJ,
      gasCellEnergyJ: [...state.gasEnergyJ],
      linerCellEnergyJ: [...state.linerEnergyJ],
      linerCellEnergyCorrectionJ: [
        ...(state.linerEnergyCorrectionJ ?? state.linerEnergyJ.map(() => 0)),
      ],
      linerTemperatureK: solid.temperatureK,
      intervalGasWallHeatJ: acceptedStep.thermal.gasExchangeJ,
      jouleByGasCellW,
      torqueByGasCellNm,
      joulePowerW: result.electrical.jouleW,
      mechanicalPowerW: result.electrical.mechanicalW,
      stepOmegaMismatchRadS: acceptedStep.maxOmegaMismatchRadS,
      stepMechanicalEndpointDefectJ: acceptedStep.mechanicalEndpointDefectJ,
      thermalRowResidualJ: acceptedStep.thermal.maximumRowResidualJ,
      electricalEnergyResidualW: result.electrical.energyResidualW,
      inertiaKgM2: [...result.momentum.grid.inertiaKgM2],
      intervalElectricalWorkJ: acceptedStep.inputWorkJ,
      maxCellCurrentResidualA: result.electrical.maxCellCurrentResidualA,
    };
    if (
      Object.values(record)
        .flat()
        .some((v) => !Number.isFinite(v))
    )
      throw new RangeError('Spatial lab cell result exceeds the finite domain.');
    return record;
  };
  const initialVoltage = activeSteps > 0 ? config.contactVoltageV : 0;
  const initial = stepper(activeSteps > 0)(state, 0);
  const snapshots = [snapshot(0, initialVoltage, initial)];
  if (config.durationS > 0)
    for (let i = 1; i <= config.steps; i++) {
      const dt = config.durationS / config.steps,
        result = stepper(i <= activeSteps)(state, dt);
      state = result.state;
      const increment = result.momentum.increment;
      budgets.electricWorkJ += result.inputWorkJ;
      budgets.driveImpulseKgM2S += increment.driveImpulseKgM2S;
      budgets.wallImpulseKgM2S += increment.wallImpulseKgM2S;
      budgets.wallWorkJ += increment.wallWorkJ;
      budgets.numericalLossJ += increment.numericalLossJ;
      budgets.coolingEnergyJ += result.thermal.coolingEnergyJ;
      budgets.maxStepEnergyResidualJ = Math.max(
        budgets.maxStepEnergyResidualJ,
        Math.abs(result.energyResidualJ),
      );
      budgets.maxStepAngularResidualKgM2S = Math.max(
        budgets.maxStepAngularResidualKgM2S,
        Math.abs(result.momentum.angularResidualKgM2S),
      );
      const switched = i === activeSteps && i < config.steps;
      const endpoint = switched ? stepper(false)(state, 0) : result;
      const voltage =
        i < activeSteps || (i === config.steps && activeSteps === config.steps)
          ? config.contactVoltageV
          : 0;
      snapshots.push(
        snapshot(i === config.steps ? config.durationS : i * dt, voltage, endpoint, result),
      );
    }
  const final = snapshots.at(-1)!;
  const linerChangeJ = sum(
    state.linerEnergyJ.map(
      (u, i) => u - initialLinerEnergy[i] + (state.linerEnergyCorrectionJ?.[i] ?? 0),
    ),
  );
  budgets.energyResidualJ =
    final.kineticJ +
    (final.gasEnergyJ - initialGasJ) +
    linerChangeJ +
    budgets.coolingEnergyJ -
    budgets.electricWorkJ -
    budgets.wallWorkJ +
    budgets.numericalLossJ;
  budgets.angularResidualKgM2S =
    final.angularMomentumKgM2S - budgets.driveImpulseKgM2S - budgets.wallImpulseKgM2S;
  if (Object.values(budgets).some((v) => !Number.isFinite(v)))
    throw new RangeError('Spatial lab cell budgets exceed the finite domain.');
  return {
    schemaVersion: 1 as const,
    kind: 'spatial-argon-experiment' as const,
    config,
    conditions: {
      material: 'argon' as const,
      radiusM: R,
      lengthM: L,
      groundedDiskRadiusM: R / Math.sqrt(2),
      speciesMassKg: [ARGON_KG, ARGON_KG] as const,
      diffusivityM2S: 0.001,
      sigmaPerpSM: 0.01,
      sigmaParallelSM: 0.1,
      gasWallWK: 0.1,
      linerThicknessM: 0.001,
      linerMaterial: 'tungsten' as const,
      coolingWK: 0,
    },
    assumptions: [
      'This voltage-driven argon cell is a concept model. It does not match a Wijnakker apparatus or Marathon machine.',
      'The common Ω(r) does not depend on z. Electrical fields depend on r and z. Equal-mass passive labels do not calculate isotope enrichment or separate ion and neutral velocities.',
      'The outer cylinder has the prescribed voltage. The grounded upper disk covers exactly half the end area on all permitted meshes. Other faces insulate total current.',
      'After a pulse, both contacts connect to ground. This makes a shorted circuit, not an open circuit or discharge quench. Stored switch samples use right-continuous voltage and current.',
      'Diagonal electrical conductivity, diffusion and the gas–wall film are prescribed inputs. Neutral transport depends on temperature within the source bounds. The model does not calculate electron energy, chemistry or Hall force.',
      'Joule heating adds energy directly to the common gas. The model does not calculate the energy division between electrons and heavy particles.',
      'Density controls give exploration bounds, not validated continuum limits. At low density, rarefaction can invalidate local viscosity, Fourier heat conduction and the gas–wall film. No Knudsen or accommodation qualification applies.',
      'The model calculates closed radial species transport and spatial gas/tungsten energy. It does not calculate radial fluid inertia, axial momentum, extraction or self-consistent ionization.',
      'This short research trajectory uses a coarse grid. Historical startup and refinement failures stay in the records. Qualification from other studies does not apply.',
    ],
    experimentallyQualified: false as const,
    numericallyQualified: false as const,
    liveDefaultReplaced: false as const,
    snapshots,
    budgets,
  };
}

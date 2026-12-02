import type { FusionBeamConfig } from './fusion-reactor.js';
import {
  DEFAULT_COUPLED_TARGET,
  backingCellEdge,
  simulateCoupledTarget,
  targetConductionConfig,
  type CoupledTargetConfig,
} from './coupled-target.js';
import { normalizeImplantationWeights } from './target-material.js';
import { frozenTargetRadiation } from './target-radiation.js';
import { DT_ONLY_OUTPUT, resolveMaterialGeometry } from './material-realism.js';

export type CoupledTargetResult = ReturnType<typeof simulateCoupledTarget>;

export interface CoupledTargetWasmExports {
  memory: WebAssembly.Memory;
  mass_particles_alloc?: (length: number) => number;
  mass_particles_free?: (pointer: number, length: number) => void;
  coupled_target_alloc?: (length: number) => number;
  coupled_target_free?: (pointer: number, length: number) => void;
  coupled_target_solve: (
    params: number,
    paramsLen: number,
    weights: number,
    weightsLen: number,
    radiationCellW: number,
    radiationLen: number,
    schedule: number,
    scheduleLen: number,
    summary: number,
    summaryLen: number,
    historyOut: number,
    historyOutLen: number,
  ) => number;
}

export type CoupledTargetWasmModule =
  | WebAssembly.Instance
  | WebAssembly.Exports
  | CoupledTargetWasmExports;

const PARAMS_LEN = 39;
const SUMMARY_LEN = 5;
const SAMPLE_SCALARS = 28;

function resolveExports(module: CoupledTargetWasmModule): {
  memory: WebAssembly.Memory;
  alloc: (length: number) => number;
  free: (pointer: number, length: number) => void;
  solve: CoupledTargetWasmExports['coupled_target_solve'];
} {
  const raw =
    'exports' in module && module.exports && typeof module.exports === 'object'
      ? (module.exports as Partial<CoupledTargetWasmExports>)
      : (module as Partial<CoupledTargetWasmExports>);
  const memory = raw.memory;
  const solve = raw.coupled_target_solve;
  const alloc = raw.mass_particles_alloc ?? raw.coupled_target_alloc;
  const free = raw.mass_particles_free ?? raw.coupled_target_free;
  if (
    !(memory instanceof WebAssembly.Memory) ||
    typeof solve !== 'function' ||
    typeof alloc !== 'function' ||
    typeof free !== 'function'
  )
    throw new Error(
      'WASM module is missing required coupled_target exports (memory, alloc/free, coupled_target_solve).',
    );
  return { memory, alloc, free, solve };
}

function throwForStatus(status: number, maxAttempts: number): never {
  switch (status) {
    case 1:
      throw new RangeError(
        'Coupled target requires finite physical coefficients, valid material capacity, 2–32 depth cells, 10–1000 samples, bounded tolerances and at most 4096 pulse periods.',
      );
    case 2:
      throw new RangeError('Coupled target exceeds the finite numeric domain.');
    case 3:
      throw new RangeError('Raw target packing exceeds the numerical roundoff admission bound.');
    case 4:
      throw new RangeError(
        'Atomic stopping or D–T cross-section fit left its supported energy domain.',
      );
    case 5:
      throw new RangeError(
        'The evolving neutron source left the frozen radiation response domain. Rerun transport for this source.',
      );
    case 6:
      throw new RangeError(
        `Coupled target exceeded its ${maxAttempts} adaptive-attempt budget; refine the declared scenario.`,
      );
    case 7:
      throw new RangeError('Coupled target needs a timestep below floating-point resolution.');
    case 8:
      throw new RangeError('Coupled target output exceeds the finite numeric domain.');
    case 9:
      throw new RangeError('Conduction solve exceeds the finite numeric domain.');
    case 10:
      throw new RangeError('Isotope transport solve exceeds the finite numeric domain.');
    default:
      throw new RangeError(`Coupled target Rust solver failed with status code ${status}.`);
  }
}

/**
 * Rust/WASM accelerated coupled target PDE solver.
 * Marshals `simulateCoupledTarget(beam, config)` into WASM linear memory,
 * runs `coupled_target_solve`, unpacks the identical result structure,
 * and frees every WASM allocation in a `finally` block.
 */
export function simulateCoupledTargetWasm(
  wasm: CoupledTargetWasmModule,
  beam: FusionBeamConfig,
  config: CoupledTargetConfig = { ...DEFAULT_COUPLED_TARGET },
  observeTemperature?: (timeS: number, temperatureK: readonly number[]) => void,
): CoupledTargetResult {
  if (observeTemperature !== undefined)
    return simulateCoupledTarget(beam, config, observeTemperature);

  const { memory, alloc, free, solve } = resolveExports(wasm);
  const c = { ...config };
  const n = c.depthCells;
  const nb = c.backingCells;
  const column = beam.materialColumnM2;
  const area = beam.beamAreaM2;
  const maxAttempts = c.maxAdaptiveAttempts === undefined ? 50000 : c.maxAdaptiveAttempts;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 1000000)
    throw new RangeError('Adaptive attempt budget must be an integer from 1 to 1000000.');
  if (beam.stoppingModel !== 'geant4-bragg')
    throw new RangeError('Coupled target requires explicit material stopping mode.');

  const numbers = Object.keys(DEFAULT_COUPLED_TARGET).map((k) => c[k as keyof CoupledTargetConfig]);
  if (
    column === undefined ||
    !numbers.every((v) => typeof v === 'number' && Number.isFinite(v)) ||
    !Number.isInteger(n) ||
    n < 2 ||
    n > 32 ||
    !Number.isInteger(nb) ||
    nb < 1 ||
    nb > 64 ||
    !Number.isInteger(c.samples) ||
    c.samples < 10 ||
    c.samples > 1000 ||
    ![
      column,
      area,
      beam.beamCurrentA,
      beam.beamEnergyKeV,
      beam.targetColumnM2,
      beam.exposureS,
      beam.alphaDepositedFraction,
    ].every(Number.isFinite) ||
    column <= 0 ||
    area <= 0 ||
    beam.beamCurrentA < 0 ||
    beam.beamEnergyKeV < 20 ||
    beam.beamEnergyKeV > 500 ||
    beam.targetColumnM2 < 0 ||
    beam.targetColumnM2 > column ||
    beam.exposureS < 0 ||
    beam.alphaDepositedFraction < 0 ||
    beam.alphaDepositedFraction > 1 ||
    [
      c.filmThicknessM,
      c.backingThicknessM,
      c.filmConductivityWMK,
      c.backingConductivityWMK,
      c.filmHeatCapacityJm3K,
      c.backingHeatCapacityJm3K,
      c.coolantK,
      c.initialK,
      c.pulsePeriodS,
      c.maxStepS,
    ].some((v) => v <= 0) ||
    [
      c.filmConductivityWMK,
      c.backingConductivityWMK,
      c.contactResistanceM2KPerW,
      c.backHeatTransferWM2K,
      c.diffusivityM2S,
      c.diffusionActivationEV,
      c.releaseAttemptRateS,
      c.releaseActivationEV,
      c.surfaceReleaseVelocityMS,
      c.surfaceReleaseActivationEV,
      c.backPermeationVelocityMS,
      c.backPermeationActivationEV,
      c.renewalRateS,
      c.cooldownS,
    ].some((v) => v < 0) ||
    [c.replacementProbability, c.renewalTritiumFraction, c.pulseDuty].some((v) => v < 0 || v > 1) ||
    c.relativeTolerance < 1e-8 ||
    c.relativeTolerance > 1e-2 ||
    c.absoluteTolerance < 1e-12 ||
    c.absoluteTolerance > 1e-4 ||
    Math.ceil(beam.exposureS / c.pulsePeriodS) > 4096
  )
    throw new RangeError(
      'Coupled target requires finite physical coefficients, valid material capacity, 2–32 depth cells, 10–1000 samples, bounded tolerances and at most 4096 pulse periods.',
    );

  if (c.implantationWeights !== undefined && !Array.isArray(c.implantationWeights))
    throw new RangeError('Implantation weights must be an array when supplied.');
  const rawWeights: readonly number[] =
    c.implantationWeights === undefined ? Array<number>(n).fill(1) : c.implantationWeights;
  const normalizedWeights = normalizeImplantationWeights(rawWeights);
  if (normalizedWeights.length !== n)
    throw new RangeError('Implantation weights must match the target depth cells.');

  const m = n + nb;
  const dz = c.filmThicknessM / n;
  const totalS = beam.exposureS + c.cooldownS;
  const thermal = targetConductionConfig(c);
  const edges = [0];
  for (const cell of thermal.cells) edges.push(edges[edges.length - 1] + cell.widthM);
  const radiation = frozenTargetRadiation(beam, c, edges);

  const timesSet = new Set([0, beam.exposureS, totalS]);
  const switches = new Map<number, boolean>();
  for (let i = 0; i <= c.samples; i++) timesSet.add((totalS * i) / c.samples);
  if (c.pulseDuty > 0) {
    for (let k = 0; k * c.pulsePeriodS < beam.exposureS; k++) {
      const start = k * c.pulsePeriodS;
      const end = Math.min(beam.exposureS, start + c.pulseDuty * c.pulsePeriodS);
      timesSet.add(start);
      timesSet.add(end);
      switches.set(start, true);
      switches.set(end, false);
    }
  }
  switches.set(beam.exposureS, false);
  const isOn = (t: number) =>
    beam.beamCurrentA > 0 &&
    t < beam.exposureS &&
    c.pulseDuty > 0 &&
    (switches.get(t) ?? t % c.pulsePeriodS < c.pulseDuty * c.pulsePeriodS);
  const sortedTimes = [...timesSet].sort((a, b) => a - b);
  const kCount = sortedTimes.length;
  const scheduleLen = 3 * kCount;
  const stride = SAMPLE_SCALARS + 2 * m + 4 * n;
  const historyOutLen = kCount * stride;

  const allocations: [number, number][] = [];
  const allocate = (len: number) => {
    const ptr = alloc(len);
    allocations.push([ptr, len]);
    return ptr;
  };

  try {
    const paramsPtr = allocate(PARAMS_LEN);
    const weightsPtr = allocate(n);
    const radiationPtr = allocate(m);
    const schedulePtr = allocate(scheduleLen);
    const summaryPtr = allocate(SUMMARY_LEN);
    const historyPtr = allocate(historyOutLen);

    // Create typed array views AFTER all allocations so memory.grow() cannot detach them.
    const paramsView = new Float64Array(memory.buffer, paramsPtr, PARAMS_LEN);
    paramsView.set([
      n,
      nb,
      beam.beamEnergyKeV,
      beam.beamCurrentA,
      area,
      column,
      beam.targetColumnM2,
      beam.exposureS,
      beam.alphaDepositedFraction,
      c.filmThicknessM,
      c.filmConductivityWMK,
      c.filmHeatCapacityJm3K,
      c.backingThicknessM,
      c.backingConductivityWMK,
      c.backingHeatCapacityJm3K,
      c.contactResistanceM2KPerW,
      c.backHeatTransferWM2K,
      c.coolantK,
      c.initialK,
      c.replacementProbability,
      c.diffusivityM2S,
      c.diffusionActivationEV,
      c.releaseAttemptRateS,
      c.releaseActivationEV,
      c.surfaceReleaseVelocityMS,
      c.surfaceReleaseActivationEV,
      c.backPermeationVelocityMS,
      c.backPermeationActivationEV,
      c.renewalRateS,
      c.renewalTritiumFraction,
      c.pulsePeriodS,
      c.pulseDuty,
      c.cooldownS,
      c.relativeTolerance,
      c.absoluteTolerance,
      c.maxStepS,
      maxAttempts,
      radiation ? 1 : 0,
      radiation ? radiation.totalW : 0,
    ]);

    const weightsView = new Float64Array(memory.buffer, weightsPtr, n);
    weightsView.set(rawWeights);

    const radiationView = new Float64Array(memory.buffer, radiationPtr, m);
    if (radiation) radiationView.set(radiation.cellPowerW);
    else radiationView.fill(0);

    const scheduleView = new Float64Array(memory.buffer, schedulePtr, scheduleLen);
    for (let k = 0; k < kCount; k++) {
      const t = sortedTimes[k];
      scheduleView[3 * k] = t;
      scheduleView[3 * k + 1] = isOn(t) ? 1 : 0;
      scheduleView[3 * k + 2] = k > 0 && isOn((sortedTimes[k - 1] + t) / 2) ? 1 : 0;
    }

    const status = solve(
      paramsPtr,
      PARAMS_LEN,
      weightsPtr,
      n,
      radiationPtr,
      m,
      schedulePtr,
      scheduleLen,
      summaryPtr,
      SUMMARY_LEN,
      historyPtr,
      historyOutLen,
    );
    if (status !== 0) throwForStatus(status, maxAttempts);

    const summaryView = new Float64Array(memory.buffer, summaryPtr, SUMMARY_LEN);
    const acceptedSteps = summaryView[0];
    const rejectedSteps = summaryView[1];
    const maxErrorRatio = summaryView[2];
    const maxPackingRoundoff = summaryView[3];
    const maxRadiationSourceDrift = summaryView[4];

    const histView = new Float64Array(memory.buffer, historyPtr, historyOutLen);
    const depthM = Array.from({ length: n }, (_, i) => (i + 0.5) * dz);
    const thermalDepthM = [
      ...depthM,
      ...Array.from(
        { length: nb },
        (_, i) => (backingCellEdge(c, i) + backingCellEdge(c, i + 1)) / 2,
      ),
    ];

    const history: CoupledTargetResult['history'] = [];
    for (let k = 0; k < kCount; k++) {
      const base = k * stride;
      const timeS = sortedTimes[k];
      const beamOn = isOn(timeS);
      const neutronRateS = histView[base];
      const neutronMeanEnergyMeV = neutronRateS > 0 ? histView[base + 1] : null;
      const assemblyHeatW = histView[base + 2];
      const radiationHeatW = histView[base + 3];
      const cumulativeNeutrons = histView[base + 4];
      const beamOnS = histView[base + 5];
      const incidentD = histView[base + 6];
      const releasedT = histView[base + 7];
      const releasedD = histView[base + 8];
      const addedT = histView[base + 9];
      const addedD = histView[base + 10];
      const retainedD = histView[base + 11];
      const unretainedD = histView[base + 12];
      const energy = {
        incidentBeamJ: histView[base + 13],
        nuclearJ: histView[base + 14],
        depositedJ: histView[base + 15],
        primaryDepositedJ: histView[base + 16],
        transportDepositedJ: histView[base + 17],
        neutronJ: histView[base + 18],
        escapingAlphaJ: histView[base + 19],
        storedChangeJ: histView[base + 20],
        coolantJ: histView[base + 21],
        beamResidualJ: histView[base + 22],
        thermalResidualJ: histView[base + 23],
      };
      const atomResiduals = {
        tritium: histView[base + 24],
        deuterium: histView[base + 25],
        sites: histView[base + 26],
        projectiles: histView[base + 27],
      };

      let pos = base + SAMPLE_SCALARS;
      const temperatureK = Array.from(histView.subarray(pos, pos + m));
      pos += m;
      const tritiumFraction = Array.from(histView.subarray(pos, pos + n));
      pos += n;
      const deuteriumFraction = Array.from(histView.subarray(pos, pos + n));
      pos += n;
      const vacancyFraction = Array.from(histView.subarray(pos, pos + n));
      pos += n;
      const cellNeutronRateS = Array.from(histView.subarray(pos, pos + n));
      pos += n;
      const cellDepositedPowerW = Array.from(histView.subarray(pos, pos + m));

      history.push({
        timeS,
        beamOn,
        depthM,
        thermalDepthM,
        temperatureK,
        tritiumFraction,
        deuteriumFraction,
        vacancyFraction,
        neutronRateS,
        neutronMeanEnergyMeV,
        cellNeutronRateS,
        assemblyHeatW,
        cellDepositedPowerW,
        radiationHeatW,
        cumulativeNeutrons,
        beamOnS,
        incidentD,
        releasedT,
        releasedD,
        addedT,
        addedD,
        retainedD,
        unretainedD,
        energy,
        atomResiduals,
      });
    }

    const final = history[history.length - 1];
    return {
      model: 'coupled-depth-target-scenario' as const,
      config: c,
      radiation: radiation
        ? { ...radiation, maxRelativeSourceDrift: maxRadiationSourceDrift }
        : null,
      initial: history[0],
      final,
      history,
      materialGeometry: resolveMaterialGeometry({
        mode: 'independent',
        materialColumnM2: column,
        filmThicknessM: c.filmThicknessM,
      }),
      reactionOutput: DT_ONLY_OUTPUT,
      solver: {
        method: 'IMEX-Euler-step-doubling' as const,
        order: 1,
        acceptedSteps,
        rejectedSteps,
        maxErrorRatio,
        maxPackingRoundoff,
        packingRoundoffBound: 64 * Number.EPSILON * n,
      },
      curves: [
        {
          label: 'Evolving D–T neutron production',
          x: history.map((s) => s.timeS),
          y: history.map((s) => s.neutronRateS),
          xLabel: 'Time (s)',
          yLabel: DT_ONLY_OUTPUT.rateLabel,
        },
        {
          label: 'Film surface-cell temperature',
          x: history.map((s) => s.timeS),
          y: history.map((s) => s.temperatureK[0]),
          xLabel: 'Time (s)',
          yLabel: 'Temperature (K)',
        },
      ],
      assumptions: [
        'This one-dimensional film has fixed Li sites and a backing with depth cells. Dimensions, thermal properties, diffusion, release, implantation weights and renewal are scenario inputs. They are not measured Marathon/LiT data.',
        'The solver calculates atomic Li + fD D + fT T stopping at each substep. It does not include compound chemistry, straggling, charge exchange, physical implantation ranges, sputtering, radiation damage or phase changes.',
        'Arrivals that do not fuse make a random replacement attempt with a specified probability. Normalized depth weights give conditional replacement locations. They do not give a BCA implantation prediction or a reflected fraction.',
        'D/T/vacancies use Fick diffusion with equal coefficients and no flux at the boundaries. Arrhenius prefactors, activation energies and replacement/renewal rates have no experimental calibration. Default diffusion, release and renewal are zero.',
        'Bulk release uses a specified volumetric loss. Optional front release and back permeation use boundary velocities divided by cell width. Both create vacancies and remove isotopes. These inputs do not give a measured LiT surface or permeation law.',
        'Renewal replaces site contents from an external D/T supply and removes the old contents. It does not create tritium through breeding. The fixed-host thermal calculation does not include released-isotope enthalpy or binding/reaction heat.',
        'Surviving beam energy stops at a zero-range interface on the backing side. Film/contact and backing half-cell resistances divide this massless face source. This approximation does not give a resolved or calibrated stopping range in the backing. The isotope balance counts non-retained projectiles; it does not assign their energy to assembly escape. Neutron energy without a return-heating profile and alpha energy without specified deposition leave the thermal model.',
        'The conservative first-order IMEX method compares one full step with two half steps and accepts the positive half-step state. Steps end exactly at pulse edges and beam shutoff. Global error can exceed the local-error estimate.',
        radiation
          ? 'Radiation heating uses the verified cold, frozen-source SALAMANDER profile during the beam pulse. Neutron film heating is resolved; secondary film heating has a temperature sensitivity bound. Source drift must remain below 1e-6. This is not temperature-coupled transport. The primary balance uses primaryDepositedJ and neutronJ (neutron production energy). The thermal balance uses depositedJ = primaryDepositedJ + transportDepositedJ. Radiation escape and secondary reaction Q are not separately scored; the complete radiation energy balance remains open.'
          : 'Returning radiation heating is disabled.',
        'Atomic stopping uses normalized composition only for small raw T/D/vacancy packing errors. The maximum difference from one is 64 machine epsilons times the film-cell count. Raw populations and isotope balances stay unchanged. Larger packing errors cause rejection.',
      ],
    };
  } finally {
    for (let i = allocations.length - 1; i >= 0; i--) {
      const [ptr, len] = allocations[i];
      free(ptr, len);
    }
  }
}

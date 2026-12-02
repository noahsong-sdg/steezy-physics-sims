import { E_CHARGE } from './physics.js';
import { dtCrossSectionM2, type FusionBeamConfig } from './fusion-reactor.js';
import { stoppingForComposition, normalizeImplantationWeights } from './target-material.js';
import { advanceTargetConduction, type TargetConductionConfig } from './target-conduction.js';
import { advanceTargetIsotope } from './target-isotopes.js';
import { frozenTargetRadiation, type RadiationBacking } from './target-radiation.js';
import { resolveMaterialGeometry, DT_ONLY_OUTPUT } from './material-realism.js';

/** Scenario coefficients, not calibrated LiT properties or Marathon dimensions. */
export interface CoupledTargetConfig {
  depthCells: number;
  backingCells: number;
  filmThicknessM: number;
  filmConductivityWMK: number;
  filmHeatCapacityJm3K: number;
  backingThicknessM: number;
  backingConductivityWMK: number;
  backingHeatCapacityJm3K: number;
  contactResistanceM2KPerW: number;
  backHeatTransferWM2K: number;
  coolantK: number;
  initialK: number;
  replacementProbability: number;
  implantationWeights?: readonly number[];
  /** Arrhenius prefactors and activation energies, supplied as scenario inputs. */
  diffusivityM2S: number;
  diffusionActivationEV: number;
  releaseAttemptRateS: number;
  releaseActivationEV: number;
  surfaceReleaseVelocityMS: number;
  surfaceReleaseActivationEV: number;
  backPermeationVelocityMS: number;
  backPermeationActivationEV: number;
  renewalRateS: number;
  renewalTritiumFraction: number;
  pulsePeriodS: number;
  pulseDuty: number;
  cooldownS: number;
  relativeTolerance: number;
  absoluteTolerance: number;
  maxStepS: number;
  samples: number;
  /** Runtime budget. Omitted values retain the 50,000-attempt limit. */
  maxAdaptiveAttempts?: number;
  radiationBacking?: RadiationBacking;
}
export const DEFAULT_COUPLED_TARGET: CoupledTargetConfig = {
  depthCells: 8,
  backingCells: 4,
  filmThicknessM: 1e-6,
  filmConductivityWMK: 5,
  filmHeatCapacityJm3K: 2e6,
  backingThicknessM: 0.001,
  backingConductivityWMK: 100,
  backingHeatCapacityJm3K: 3e6,
  contactResistanceM2KPerW: 0,
  backHeatTransferWM2K: 5000,
  coolantK: 293.15,
  initialK: 293.15,
  replacementProbability: 0,
  diffusivityM2S: 0,
  diffusionActivationEV: 0,
  releaseAttemptRateS: 0,
  releaseActivationEV: 0,
  surfaceReleaseVelocityMS: 0,
  surfaceReleaseActivationEV: 0,
  backPermeationVelocityMS: 0,
  backPermeationActivationEV: 0,
  renewalRateS: 0,
  renewalTritiumFraction: 1,
  pulsePeriodS: 1,
  pulseDuty: 1,
  cooldownS: 5,
  relativeTolerance: 1e-4,
  absoluteTolerance: 1e-8,
  maxStepS: 0.2,
  samples: 80,
};

const KEV_J = 1000 * E_CHARGE,
  KB_EV = 8.617333262145e-5,
  Q_KEV = 17600;
interface State {
  t: number[];
  d: number[];
  v: number[];
  temperature: number[];
  tRoundoff: number[];
  dRoundoff: number[];
  vRoundoff: number[];
  fused: number;
  incident: number;
  retained: number;
  unretained: number;
  releasedT: number;
  releasedD: number;
  addedT: number;
  addedD: number;
  beamOnS: number;
  incidentEnergy: number;
  nuclearEnergy: number;
  depositedEnergy: number;
  transportEnergy: number;
  neutronEnergy: number;
  escapingAlphaEnergy: number;
  coolantEnergy: number;
}
interface BeamPlan {
  reaction: number[];
  heat: number[];
  neutron: number;
  alphaEscape: number;
  probability: number;
}
/** Eliminate a massless internal face carrying heat Q. With resistances RL/RR,
 * Tface=(Q+TL/RL+TR/RR)/(1/RL+1/RR). Its Q forcing reaches the left
 * node as Q*RR/(RL+RR), and right as Q*RL/(RL+RR); conductance is unchanged.
 * Backing-side absorption puts the contact resistance in RL, not RR.
 */
export function splitInterfaceHeat(leftResistance: number, rightResistance: number) {
  if (
    ![leftResistance, rightResistance].every((r) => Number.isFinite(r) && r > 0) ||
    !Number.isFinite(leftResistance + rightResistance)
  )
    throw new RangeError('Interface heat needs positive finite half-cell resistances.');
  return {
    leftFraction: rightResistance / (leftResistance + rightResistance),
    rightFraction: leftResistance / (leftResistance + rightResistance),
  };
}
const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
const meanPosition = (tau: number) =>
  tau < 1e-3 ? 0.5 - tau / 12 + tau ** 3 / 720 : 1 / tau - 1 / Math.expm1(tau);

/** Fixed-cell composition, RK4 energy path and midpoint reaction quadrature. */
function depthBeam(
  beam: FusionBeamConfig,
  c: CoupledTargetConfig,
  state: State,
  recordPacking: (residual: number) => void,
): BeamPlan {
  const n = c.depthCells,
    siteStep = beam.materialColumnM2! / n / 4;
  const reaction = Array<number>(n).fill(0),
    heat = Array<number>(n + c.backingCells).fill(0);
  let energy = beam.beamEnergyKeV,
    survival = 1,
    neutron = 0,
    alphaEscape = 0;
  for (let i = 0; i < n; i++) {
    const occupied = state.t[i] + state.d[i],
      total = occupied + state.v[i],
      residual = Math.abs(total - 1);
    if (
      ![state.t[i], state.d[i], state.v[i], total].every((v) => Number.isFinite(v) && v >= 0) ||
      total === 0 ||
      residual > 64 * Number.EPSILON * n
    )
      throw new RangeError('Raw target packing exceeds the numerical roundoff admission bound.');
    recordPacking(residual);
    // Convert raw numerical occupancies to a composition only within the
    // roundoff bound. Never modify populations or their conservation ledgers.
    const hydrogen = occupied / total,
      tritium = occupied === 0 ? 0 : hydrogen * (state.t[i] / occupied),
      deuterium = hydrogen - tritium;
    for (let j = 0; j < 4; j++) {
      const stopping = (e: number) =>
        stoppingForComposition(e, { tritiumFraction: tritium, deuteriumFraction: deuterium })
          .totalKeVM2;
      const left = energy,
        a = stopping(left),
        b = stopping(left - (siteStep * a) / 2),
        d = stopping(left - (siteStep * b) / 2),
        f = stopping(left - siteStep * d);
      energy = left - (siteStep * (a + 2 * b + 2 * d + f)) / 6;
      stopping(energy);
      const tau = siteStep * state.t[i] * dtCrossSectionM2((0.6 * (left + energy)) / 2);
      const attenuation = -Math.expm1(-tau),
        reacted = survival * attenuation;
      const stopped = (left - energy) * survival * (tau === 0 ? 1 : attenuation / tau);
      const reactionEnergy = reacted * (left - (left - energy) * meanPosition(tau));
      const alpha = 0.2 * Q_KEV * reacted + 0.44 * reactionEnergy;
      reaction[i] += reacted;
      heat[i] += stopped + beam.alphaDepositedFraction * alpha;
      neutron += 0.8 * Q_KEV * reacted + 0.56 * reactionEnergy;
      alphaEscape += (1 - beam.alphaDepositedFraction) * alpha;
      survival *= Math.exp(-tau);
    }
  }
  const split = splitInterfaceHeat(
    c.filmThicknessM / n / (2 * c.filmConductivityWMK) + c.contactResistanceM2KPerW,
    backingCellWidth(c, 0) / (2 * c.backingConductivityWMK),
  );
  heat[n - 1] += survival * energy * split.leftFraction;
  heat[n] = survival * energy * split.rightFraction; // Explicit zero-range absorption at the backing-side interface.
  return { reaction, heat, neutron, alphaEscape, probability: sum(reaction) };
}

function backingCellWidth(c: CoupledTargetConfig, i: number) {
  return (c.backingThicknessM * (2 * i + 1)) / c.backingCells ** 2;
}

export function backingCellEdge(c: CoupledTargetConfig, i: number) {
  return c.filmThicknessM + c.backingThicknessM * (i / c.backingCells) ** 2;
}

export function targetConductionConfig(c: CoupledTargetConfig): TargetConductionConfig {
  const cells = Array.from({ length: c.depthCells }, () => ({
    widthM: c.filmThicknessM / c.depthCells,
    conductivityWMK: c.filmConductivityWMK,
    volumetricHeatCapacityJm3K: c.filmHeatCapacityJm3K,
  }));
  for (let i = 0; i < c.backingCells; i++)
    cells.push({
      widthM: backingCellWidth(c, i),
      conductivityWMK: c.backingConductivityWMK,
      volumetricHeatCapacityJm3K: c.backingHeatCapacityJm3K,
    });
  const contact = Array<number>(c.depthCells + c.backingCells - 1).fill(0);
  contact[c.depthCells - 1] = c.contactResistanceM2KPerW;
  return {
    cells,
    contactResistanceM2KPerW: contact,
    coolantK: c.coolantK,
    backHeatTransferWM2K: c.backHeatTransferWM2K,
  };
}

/** Coupled depth scenario. All coefficients and the atomic stopping closure remain conditional. */
export function simulateCoupledTarget(
  beam: FusionBeamConfig,
  config: CoupledTargetConfig = { ...DEFAULT_COUPLED_TARGET },
  observeTemperature?: (timeS: number, temperatureK: readonly number[]) => void,
) {
  const c = { ...config },
    n = c.depthCells,
    column = beam.materialColumnM2!,
    area = beam.beamAreaM2;
  const maxAttempts = c.maxAdaptiveAttempts === undefined ? 50000 : c.maxAdaptiveAttempts;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 1000000)
    throw new RangeError('Adaptive attempt budget must be an integer from 1 to 1000000.');
  if (beam.stoppingModel !== 'geant4-bragg')
    throw new RangeError('Coupled target requires explicit material stopping mode.');
  const numbers = Object.keys(DEFAULT_COUPLED_TARGET).map((k) => c[k as keyof CoupledTargetConfig]);
  if (
    !numbers.every((v) => typeof v === 'number' && Number.isFinite(v)) ||
    !Number.isInteger(n) ||
    n < 2 ||
    n > 32 ||
    !Number.isInteger(c.backingCells) ||
    c.backingCells < 1 ||
    c.backingCells > 64 ||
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
  const weights = normalizeImplantationWeights(
    c.implantationWeights === undefined ? Array<number>(n).fill(1) : c.implantationWeights,
  );
  if (weights.length !== n)
    throw new RangeError('Implantation weights must match the target depth cells.');
  const flux = beam.beamCurrentA / E_CHARGE / area,
    dz = c.filmThicknessM / n,
    totalS = beam.exposureS + c.cooldownS;
  const f0 = beam.targetColumnM2 / column,
    thermal = targetConductionConfig(c),
    initialTemperature = Array<number>(n + c.backingCells).fill(c.initialK);
  const edges = [0];
  for (const cell of thermal.cells) edges.push(edges.at(-1)! + cell.widthM);
  const radiation = frozenTargetRadiation(beam, c, edges);
  const zeros = () => Array<number>(n).fill(0);
  let state: State = {
    t: Array<number>(n).fill(f0),
    d: Array<number>(n).fill(1 - f0),
    v: zeros(),
    temperature: initialTemperature,
    tRoundoff: zeros(),
    dRoundoff: zeros(),
    vRoundoff: zeros(),
    fused: 0,
    incident: 0,
    retained: 0,
    unretained: 0,
    releasedT: 0,
    releasedD: 0,
    addedT: 0,
    addedD: 0,
    beamOnS: 0,
    incidentEnergy: 0,
    nuclearEnergy: 0,
    depositedEnergy: 0,
    transportEnergy: 0,
    neutronEnergy: 0,
    escapingAlphaEnergy: 0,
    coolantEnergy: 0,
  };
  let maxPackingRoundoff = 0;
  const beamAt = (s: State) =>
    depthBeam(beam, c, s, (r) => {
      maxPackingRoundoff = Math.max(maxPackingRoundoff, r);
    });
  const initialPlan = beamAt(state);
  let maxRadiationSourceDrift = 0;
  // A full-loading entrance-energy reference also scales reactions that begin
  // only after renewal adds T. An exactly zero-beam channel needs no fake floor.
  const referenceProbability = -Math.expm1(-column * dtCrossSectionM2(0.6 * beam.beamEnergyKeV));
  const fusionScale =
    ((flux * beam.exposureS) / column) * Math.max(initialPlan.probability, referenceProbability);
  const atomScale = Math.max(1, (flux * beam.exposureS) / column),
    energyScale = Math.max(1, flux * beam.exposureS * beam.beamEnergyKeV * KEV_J);
  if (![flux, totalS, fusionScale, atomScale, energyScale, column * area].every(Number.isFinite))
    throw new RangeError('Coupled target exceeds the finite numeric domain.');
  let acceptedSteps = 0,
    rejectedSteps = 0,
    maxErrorRatio = 0;

  function advance(s: State, dt: number, on: boolean): State | null {
    const plan = on
      ? beamAt(s)
      : {
          reaction: zeros(),
          heat: Array<number>(n + c.backingCells).fill(0),
          neutron: 0,
          alphaEscape: 0,
          probability: 0,
        };
    const j = on ? flux : 0,
      fusion = plan.reaction.map((p) => (dt * j * p * n) / column);
    if (radiation && on) {
      const drift = Math.max(
        Math.abs(plan.neutron / initialPlan.neutron - 1),
        ...plan.reaction.map((p, i) => Math.abs(p / initialPlan.reaction[i] - 1)),
      );
      maxRadiationSourceDrift = Math.max(maxRadiationSourceDrift, drift);
      if (drift > 1e-6)
        throw new RangeError(
          'The evolving neutron source left the frozen radiation response domain. Rerun transport for this source.',
        );
    }
    if (fusion.some((f, i) => f > s.t[i])) return null;
    const b = weights.map(
      (w) => (j * (1 - plan.probability) * c.replacementProbability * w * n) / column,
    );
    const release = s.temperature
      .slice(0, n)
      .map(
        (t, i) =>
          c.releaseAttemptRateS * Math.exp(-c.releaseActivationEV / (KB_EV * t)) +
          (i === 0
            ? (c.surfaceReleaseVelocityMS / dz) *
              Math.exp(-c.surfaceReleaseActivationEV / (KB_EV * t))
            : 0) +
          (i === n - 1
            ? (c.backPermeationVelocityMS / dz) *
              Math.exp(-c.backPermeationActivationEV / (KB_EV * t))
            : 0),
      );
    const diffusion = s.temperature
      .slice(0, n)
      .map((t) => c.diffusivityM2S * Math.exp(-c.diffusionActivationEV / (KB_EV * t)));
    const faces = diffusion
      .slice(1)
      .map((d, i) =>
        d === 0 || diffusion[i] === 0 ? 0 : 2 / (1 / d + 1 / diffusion[i]) / dz ** 2,
      );
    const renewal = c.renewalRateS;
    const loss = b.map((b, i) => b + release[i] + renewal);
    const tritium = advanceTargetIsotope(
      s.t,
      s.tRoundoff,
      fusion.map((f) => -f + dt * renewal * c.renewalTritiumFraction),
      loss,
      faces,
      dt,
    );
    const deuterium = advanceTargetIsotope(
      s.d,
      s.dRoundoff,
      b.map((b) => dt * (renewal * (1 - c.renewalTritiumFraction) + b)),
      loss,
      faces,
      dt,
    );
    const t = tritium.values,
      d = deuterium.values;
    const vacancy = advanceTargetIsotope(
      s.v,
      s.vRoundoff,
      fusion.map((f, i) => f + dt * release[i] * (t[i] + d[i])),
      b.map((b) => b + renewal),
      faces,
      dt,
    );
    const v = vacancy.values;
    if ([...t, ...d, ...v].some((v) => v < 0 || !Number.isFinite(v))) return null;
    const primary = plan.heat.map((e) => j * e * KEV_J);
    const forcing =
      radiation && on ? primary.map((q, i) => q + radiation.cellPowerW[i] / area) : primary;
    const heat = advanceTargetConduction(thermal, s.temperature, dt, forcing);
    return {
      t,
      d,
      v,
      tRoundoff: tritium.roundoff,
      dRoundoff: deuterium.roundoff,
      vRoundoff: vacancy.roundoff,
      temperature: heat.temperatureK,
      fused: s.fused + sum(fusion) / n,
      incident: s.incident + (dt * j) / column,
      retained: s.retained + (dt * sum(b)) / n,
      unretained:
        s.unretained + (dt * j * (1 - plan.probability) * (1 - c.replacementProbability)) / column,
      releasedT: s.releasedT + (dt * sum(t.map((t, i) => (b[i] + release[i] + renewal) * t))) / n,
      releasedD: s.releasedD + (dt * sum(d.map((d, i) => (b[i] + release[i] + renewal) * d))) / n,
      addedT: s.addedT + dt * renewal * c.renewalTritiumFraction,
      addedD: s.addedD + dt * renewal * (1 - c.renewalTritiumFraction),
      beamOnS: s.beamOnS + (on ? dt : 0),
      incidentEnergy: s.incidentEnergy + dt * j * beam.beamEnergyKeV * KEV_J,
      nuclearEnergy: s.nuclearEnergy + dt * j * plan.probability * Q_KEV * KEV_J,
      depositedEnergy: s.depositedEnergy + dt * sum(primary),
      transportEnergy: s.transportEnergy + (radiation && on ? (dt * radiation.totalW) / area : 0),
      neutronEnergy: s.neutronEnergy + dt * j * plan.neutron * KEV_J,
      escapingAlphaEnergy: s.escapingAlphaEnergy + dt * j * plan.alphaEscape * KEV_J,
      coolantEnergy: s.coolantEnergy + heat.coolantJm2,
    };
  }

  function error(a: State, b: State) {
    let result = 0;
    for (const key of ['t', 'd', 'v', 'temperature'] as const)
      for (let i = 0; i < a[key].length; i++) {
        const offset = key === 'temperature' ? c.initialK : 0;
        result = Math.max(
          result,
          Math.abs(a[key][i] - b[key][i]) /
            (c.absoluteTolerance +
              c.relativeTolerance *
                Math.max(Math.abs(a[key][i] - offset), Math.abs(b[key][i] - offset))),
        );
      }
    for (const key of [
      'fused',
      'retained',
      'unretained',
      'releasedT',
      'releasedD',
      'addedT',
      'addedD',
      'incidentEnergy',
      'nuclearEnergy',
      'depositedEnergy',
      'transportEnergy',
      'neutronEnergy',
      'escapingAlphaEnergy',
      'coolantEnergy',
    ] as const) {
      if (a[key] === b[key]) continue;
      const scale =
        key === 'fused' ? fusionScale : key.includes('Energy') ? energyScale : atomScale;
      result = Math.max(
        result,
        Math.abs(a[key] - b[key]) /
          (c.absoluteTolerance * scale +
            c.relativeTolerance * Math.max(Math.abs(a[key]), Math.abs(b[key]))),
      );
    }
    return result;
  }

  const times = new Set([0, beam.exposureS, totalS]),
    switches = new Map<number, boolean>();
  for (let i = 0; i <= c.samples; i++) times.add((totalS * i) / c.samples);
  if (c.pulseDuty > 0)
    for (let k = 0; k * c.pulsePeriodS < beam.exposureS; k++) {
      const start = k * c.pulsePeriodS,
        end = Math.min(beam.exposureS, start + c.pulseDuty * c.pulsePeriodS);
      times.add(start);
      times.add(end);
      switches.set(start, true);
      switches.set(end, false);
    }
  switches.set(beam.exposureS, false);
  const isOn = (t: number) =>
    beam.beamCurrentA > 0 &&
    t < beam.exposureS &&
    c.pulseDuty > 0 &&
    (switches.get(t) ?? t % c.pulsePeriodS < c.pulseDuty * c.pulsePeriodS);
  const depthM = Array.from({ length: n }, (_, i) => (i + 0.5) * dz),
    thermalDepthM = [
      ...depthM,
      ...Array.from(
        { length: c.backingCells },
        (_, i) => (backingCellEdge(c, i) + backingCellEdge(c, i + 1)) / 2,
      ),
    ];
  function sample(timeS: number, s: State) {
    const beamOn = isOn(timeS),
      plan = beamOn ? beamAt(s) : null,
      rate = beamOn ? beam.beamCurrentA / E_CHARGE : 0;
    const stored = sum(
      thermal.cells.map(
        (cell, i) =>
          cell.widthM * cell.volumetricHeatCapacityJm3K * (s.temperature[i] - c.initialK),
      ),
    );
    const counts = column * area,
      neutronRateS = rate * (plan?.probability ?? 0);
    const energy = {
      incidentBeamJ: s.incidentEnergy * area,
      nuclearJ: s.nuclearEnergy * area,
      depositedJ: (s.depositedEnergy + s.transportEnergy) * area,
      primaryDepositedJ: s.depositedEnergy * area,
      transportDepositedJ: s.transportEnergy * area,
      neutronJ: s.neutronEnergy * area,
      escapingAlphaJ: s.escapingAlphaEnergy * area,
      storedChangeJ: stored * area,
      coolantJ: s.coolantEnergy * area,
      beamResidualJ:
        (s.incidentEnergy +
          s.nuclearEnergy -
          s.depositedEnergy -
          s.neutronEnergy -
          s.escapingAlphaEnergy) *
        area,
      thermalResidualJ: (s.depositedEnergy + s.transportEnergy - stored - s.coolantEnergy) * area,
    };
    const result = {
      timeS,
      beamOn,
      depthM,
      thermalDepthM,
      temperatureK: [...s.temperature],
      tritiumFraction: [...s.t],
      deuteriumFraction: [...s.d],
      vacancyFraction: [...s.v],
      neutronRateS,
      neutronMeanEnergyMeV: neutronRateS > 0 ? plan!.neutron / plan!.probability / 1000 : null,
      cellNeutronRateS: (plan?.reaction ?? zeros()).map((p) => rate * p),
      assemblyHeatW:
        rate * sum(plan?.heat ?? []) * KEV_J + (beamOn && radiation ? radiation.totalW : 0),
      cellDepositedPowerW: thermal.cells.map(
        (_, i) =>
          rate * (plan?.heat[i] ?? 0) * KEV_J + (beamOn && radiation ? radiation.cellPowerW[i] : 0),
      ),
      radiationHeatW: beamOn && radiation ? radiation.totalW : 0,
      cumulativeNeutrons: s.fused * counts,
      beamOnS: s.beamOnS,
      incidentD: s.incident * counts,
      releasedT: s.releasedT * counts,
      releasedD: s.releasedD * counts,
      addedT: s.addedT * counts,
      addedD: s.addedD * counts,
      retainedD: s.retained * counts,
      unretainedD: s.unretained * counts,
      energy,
      atomResiduals: {
        tritium: (f0 + s.addedT - sum(s.t) / n - s.fused - s.releasedT) * counts,
        deuterium: (1 - f0 + s.addedD + s.retained - sum(s.d) / n - s.releasedD) * counts,
        sites: Math.max(...s.t.map((t, i) => Math.abs(t + s.d[i] + s.v[i] - 1))) * counts,
        projectiles: (s.incident - s.fused - s.retained - s.unretained) * counts,
      },
    };
    if (
      [
        ...Object.values(result),
        ...Object.values(energy),
        ...Object.values(result.atomResiduals),
      ].some((v) => typeof v === 'number' && !Number.isFinite(v))
    )
      throw new RangeError('Coupled target output exceeds the finite numeric domain.');
    return result;
  }
  const history = [sample(0, state)];
  let time = 0,
    step = Math.min(c.maxStepS, totalS);
  observeTemperature?.(0, [...state.temperature]);
  for (const target of [...times].sort((a, b) => a - b).slice(1)) {
    const on = isOn((time + target) / 2);
    while (time < target) {
      if (acceptedSteps + rejectedSteps >= maxAttempts)
        throw new RangeError(
          `Coupled target exceeded its ${maxAttempts} adaptive-attempt budget; refine the declared scenario.`,
        );
      const dt = Math.min(step, target - time);
      if (time + dt === time)
        throw new RangeError('Coupled target needs a timestep below floating-point resolution.');
      const coarse = advance(state, dt, on),
        half = advance(state, dt / 2, on),
        fine = half && advance(half, dt / 2, on);
      const estimate = coarse && fine ? error(coarse, fine) : Infinity;
      if (fine && estimate <= 1) {
        observeTemperature?.(time + dt / 2, [...half.temperature]);
        state = fine;
        time = dt === target - time ? target : time + dt;
        observeTemperature?.(time, [...state.temperature]);
        acceptedSteps++;
        maxErrorRatio = Math.max(maxErrorRatio, estimate);
        step = Math.min(
          c.maxStepS,
          dt * (estimate === 0 ? 2 : Math.min(2, 0.9 / Math.sqrt(estimate))),
        );
      } else {
        rejectedSteps++;
        step = dt * (Number.isFinite(estimate) ? Math.max(0.1, 0.9 / Math.sqrt(estimate)) : 0.2);
      }
    }
    history.push(sample(target, state));
  }
  const final = history.at(-1)!;
  return {
    model: 'coupled-depth-target-scenario' as const,
    config: c,
    radiation: radiation ? { ...radiation, maxRelativeSourceDrift: maxRadiationSourceDrift } : null,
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
}

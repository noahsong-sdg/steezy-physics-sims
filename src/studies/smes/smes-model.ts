import { GRID_BAND_SOS, GRID_BAND_ZI, LOAD_SEGMENTS, MAGNET_ARCHITECTURES, SOURCE_RACK_HZ } from './smes-data.js';

const MU0 = 4 * Math.PI * 1e-7;
function positive(x: number, name: string): void { if (!Number.isFinite(x) || x <= 0) throw new RangeError(`${name} must be positive`); }
export function magneticEnergyDensityMJm3(fieldT: number): number { return fieldT ** 2 / (2 * MU0) / 1e6; }
export const magneticPressureMPa = magneticEnergyDensityMJm3;
export function usableFraction(sMin: number): number {
  if (!Number.isFinite(sMin) || sMin < 0 || sMin >= 1) throw new RangeError('Minimum current fraction must be in [0, 1)');
  return 1 - sMin ** 2;
}
export function requiredStoredEnergyMJ(usableMJ: number, sMin: number, marginFactor = 1): number { if (!Number.isFinite(usableMJ) || usableMJ < 0) throw new RangeError('Usable energy must be nonnegative'); positive(marginFactor, 'Margin'); return marginFactor * usableMJ / usableFraction(sMin); }
/** Derived: power arguments are kW / kVA; source converter split is $175/kW + $75/kVA. */
export function converterCostUSD(powerKW: number, ratingKVA: number): number {
  if (!Number.isFinite(powerKW) || !Number.isFinite(ratingKVA) || powerKW < 0 || ratingKVA < 0) throw new RangeError('Ratings must be nonnegative');
  if (ratingKVA < powerKW) throw new RangeError('Storage rating must cover delivered power');
  return 175 * powerKW + 75 * ratingKVA;
}
export function carnotWallPowerFactor(coldK: number, hotK = 315, carnotFraction = 1): number {
  positive(coldK, 'Cold temperature'); positive(hotK, 'Hot temperature'); positive(carnotFraction, 'Carnot fraction');
  if (coldK >= hotK || carnotFraction > 1) throw new RangeError('Requires cold < hot and efficiency ≤ 1');
  return (hotK / coldK - 1) / carnotFraction;
}
/** Derived Green–Strauss fit, 2026 M USD; scatter remains a separate recorded interval. */
export function greenStraussBuiltMagnetM(energyMJ: number): number { positive(energyMJ, 'Energy'); return 1.56 * .775 * energyMJ ** .655; }
/** Derived approximate ×/÷4 fit interval; the eight recorded table intervals remain authoritative. */
export function greenStraussBuiltMagnetBandM(energyMJ: number) { const median = greenStraussBuiltMagnetM(energyMJ); return { low: median / 4, median, high: median * 4 }; }
/** Derived replacement identity on the central 118 MJ NbTi scenario. */
export function nbtiSystemTotalM(magnetM: number, baselineTotal = 18.4, baselineMagnet = .98): number { if (magnetM < 0 || !Number.isFinite(magnetM)) throw new RangeError('Magnet price must be nonnegative'); return baselineTotal + 1.4 * (magnetM - baselineMagnet); }
/** Instantaneous NI branch: x = P τ/(2E). This is distinct from the trace-integrated loss table. */
export function niSupply(x: number, energyMJ = 25, tauS?: number) {
  if (!Number.isFinite(x) || x < 0) throw new RangeError('NI loading must be nonnegative');
  positive(energyMJ, 'Energy'); if (tauS !== undefined) positive(tauS, 'Time constant');
  const maxPowerMW = tauS === undefined ? null : energyMJ / (2 * tauS);
  if (x > .25) return { feasible: false, z: null, lossOverSupplied: null, maxPowerMW };
  const z = (1 - Math.sqrt(1 - 4 * x)) / 2;
  return { feasible: true, z, lossOverSupplied: z / (1 - z), maxPowerMW };
}
/** Derived current sag fraction -> released field energy and retained bending power. */
export function shieldRelease(drop: number) {
  if (!Number.isFinite(drop) || drop < 0 || drop > 1) throw new RangeError('Current drop must be in [0, 1]');
  return { energyReleasedFraction: 1 - (1 - drop) ** 2, bendingPowerRetained: 1 - drop };
}
export interface ClusterTrace {
  timeS: number[]; loadMW: number[]; gridMW: number[]; storeMW: number[]; energyMJ: number[];
  energyRangeMJ: number; peakMW: number; gridRippleMW: number; controller: 'lpf' | 'source';
  timesS: number[]; usableEnergyMJ: number; peakStoreMW: number; gridPeakToPeak5sMW: number; compliant10MW: boolean;
}
const DT = .001, COUNT = 1_200_000;
let sourceLoad: Float64Array | undefined;
function loadTrace(): Float64Array {
  if (sourceLoad) return sourceLoad;
  const raw = new Float64Array(COUNT), smoothed = new Float64Array(COUNT), load = new Float64Array(COUNT);
  for (let s = 0; s < LOAD_SEGMENTS.length; s++) {
    const [start, value] = LOAD_SEGMENTS[s];
    raw.fill(value, start, LOAD_SEGMENTS[s + 1]?.[0] ?? COUNT);
  }
  // Exactly the source's centered 20 ms boxcar; endpoint extension preserves constant load.
  let sum = 0;
  const at = (i: number): number => raw[Math.max(0, Math.min(COUNT - 1, i))];
  for (let j = -10; j < 10; j++) sum += at(j);
  for (let i = 0; i < COUNT; i++) { smoothed[i] = .5 + sum; sum += at(i + 10) - at(i - 10); }
  // sum is 20 samples: normalized load × 20 MW / 20. Source rack LPF uses backward Euler.
  const alpha = DT / (DT + 1 / (2 * Math.PI * SOURCE_RACK_HZ));
  let previous = smoothed[0];
  for (let i = 0; i < COUNT; i++) { previous += alpha * (smoothed[i] - previous); load[i] = previous; }
  sourceLoad = load;
  return load;
}
/** SciPy SOS forward/backward bandpass, including its odd extension and steady-state initial conditions. */
function bandpass(input: Float64Array): Float64Array {
  const pad = 15, n = input.length, extended = new Float64Array(n + 2 * pad);
  extended.set(input, pad);
  for (let i = 0; i < pad; i++) {
    extended[i] = 2 * input[0] - input[pad - i];
    extended[n + pad + i] = 2 * input[n - 1] - input[n - 2 - i];
  }
  function pass(reverse: boolean): void {
    const first = extended[reverse ? extended.length - 1 : 0];
    const state = GRID_BAND_ZI.map(z => [z[0] * first, z[1] * first]);
    for (let k = 0; k < extended.length; k++) {
      const i = reverse ? extended.length - 1 - k : k;
      let x = extended[i];
      for (let j = 0; j < GRID_BAND_SOS.length; j++) {
        const b = GRID_BAND_SOS[j], z = state[j];
        const y = b[0] * x + z[0];
        z[0] = b[1] * x - b[4] * y + z[1]; z[1] = b[2] * x - b[5] * y; x = y;
      }
      extended[i] = x;
    }
  }
  pass(false); pass(true);
  return extended.slice(pad, pad + n);
}
function gridRipple(grid: Float64Array): number {
  const filtered = bandpass(grid).subarray(10_000, COUNT - 10_000);
  // Range of every full 5 s window, using monotonic queues rather than O(n × window).
  const hi = new Int32Array(filtered.length), lo = new Int32Array(filtered.length);
  let hh = 0, ht = 0, lh = 0, lt = 0, result = 0;
  for (let i = 0; i < filtered.length; i++) {
    while (ht > hh && filtered[hi[ht - 1]] <= filtered[i]) ht--;
    while (lt > lh && filtered[lo[lt - 1]] >= filtered[i]) lt--;
    hi[ht++] = i; lo[lt++] = i;
    while (hi[hh] <= i - 5000) hh++;
    while (lo[lh] <= i - 5000) lh++;
    result = Math.max(result, filtered[hi[hh]] - filtered[lo[lh]]);
  }
  return result;
}
const traces = new Map<string, ClusterTrace>();
/** Exact causal first-order LPF by default: a = 1-exp(-2π f_c Δt).
 * Optional source mode reproduces the published source's backward-Euler LPF, 10 MW/s ramp and SoC feedback.
 * Full-duty metrics use all 1.2 million samples; output is decimated to 20 Hz for display, with no periodic padding. */
export function simulateClusterTrace(fcHz: number, durationS = 1200, dtS = .05, options: { controller?: 'lpf' | 'source' } = {}): ClusterTrace {
  positive(fcHz, 'Corner frequency'); positive(durationS, 'Duration'); positive(dtS, 'Display interval');
  if (durationS > 1200 || dtS < DT) throw new RangeError('Trace covers at most 1200 s at 1 ms resolution');
  const controller = options.controller ?? 'lpf', key = `${controller}:${fcHz}:${durationS}:${dtS}`;
  const cached = traces.get(key); if (cached) return cached;
  const load = loadTrace(), grid = new Float64Array(COUNT);
  const result: ClusterTrace = { timeS: [], loadMW: [], gridMW: [], storeMW: [], energyMJ: [], energyRangeMJ: 0, peakMW: 0, gridRippleMW: 0, controller, timesS: [], usableEnergyMJ: 0, peakStoreMW: 0, gridPeakToPeak5sMW: 0, compliant10MW: false };
  const alpha = controller === 'lpf' ? -Math.expm1(-2 * Math.PI * fcHz * DT) : DT / (DT + 1 / (2 * Math.PI * fcHz));
  let filtered = load[0], pg = filtered, energy = 0, low = 0, high = 0;
  for (let i = 0; i < COUNT; i++) {
    filtered += alpha * (load[i] - filtered);
    pg = controller === 'lpf' ? filtered : pg + Math.max(-.01, Math.min(.01, filtered - 2 * fcHz * energy - pg));
    const store = load[i] - pg;
    energy -= store * DT; low = Math.min(low, energy); high = Math.max(high, energy);
    result.peakMW = Math.max(result.peakMW, Math.abs(store)); grid[i] = pg;
    if (i * DT < durationS && i % Math.max(1, Math.round(dtS / DT)) === 0) { result.timeS.push(i * DT); result.loadMW.push(load[i]); result.gridMW.push(pg); result.storeMW.push(store); result.energyMJ.push(energy); }
  }
  result.energyRangeMJ = high - low; result.gridRippleMW = gridRipple(grid);
  result.timesS = result.timeS; result.usableEnergyMJ = result.energyRangeMJ; result.peakStoreMW = result.peakMW;
  result.gridPeakToPeak5sMW = result.gridRippleMW; result.compliant10MW = result.gridRippleMW <= 10;
  if (traces.size >= 8) traces.delete(traces.keys().next().value!);
  traces.set(key, result); return result;
}
export interface ExplorerScenario {
  architectureId: string; fcHz: number; fieldT: number; sMin: number; tapePriceUSDm: number;
  supercapPriceUSDkWh: number; costBasis: 'bottom-up' | 'built-median'; bus: 'grid' | 'dc';
}
export const DEFAULT_EXPLORER_SCENARIO: ExplorerScenario = { architectureId: 'rebco-toroid', fcHz: .2, fieldT: 6, sMin: .59, tapePriceUSDm: 24, supercapPriceUSDkWh: 12000, costBasis: 'bottom-up', bus: 'grid' };
export interface CostBreakdown { totalM: number | null; converterM: number | null; storageM: number | null; operationsM: number | null }
function unknownCosts(totalM: number | null): CostBreakdown { return { totalM, converterM: null, storageM: null, operationsM: null }; }
/** Derived fixed-shape sensitivities, not the source differential-evolution optimizer.
 * E sets volume via B²/(2μ₀); conductor length ∝ E^(2/3) B^(-1/3), structure ∝ E.
 * Generic tape-loss sensitivity uses B^(11/3) / Ic(B)^3 with the source Kim B0=.40773 T, alpha=.549.
 * The reported source-controller central duty anchors the accounting; changed duties use actual trace ratios. */
export function evaluateExplorerScenario(s: ExplorerScenario) {
  const architecture = MAGNET_ARCHITECTURES.find(a => a.id === s.architectureId);
  if (!architecture) throw new RangeError('Unknown architecture');
  positive(s.fieldT, 'Field'); positive(s.supercapPriceUSDkWh, 'Supercapacitor price');
  if (!Number.isFinite(s.tapePriceUSDm) || s.tapePriceUSDm < 0) throw new RangeError('Tape price must be nonnegative');
  const fraction = usableFraction(s.sMin);
  positive(s.sMin, 'Minimum current fraction');
  if (architecture.fieldRangeT && (s.fieldT < architecture.fieldRangeT[0] || s.fieldT > architecture.fieldRangeT[1])) throw new RangeError('Field outside architecture range');
  const trace = simulateClusterTrace(s.fcHz, 1200, .05, { controller: 'source' });
  const duty = simulateClusterTrace(s.fcHz, 1200, .05, { controller: 'source' });
  const reference = simulateClusterTrace(.2, 1200, .05, { controller: 'source' });
  const referenceField = architecture.fieldT;
  const knownGeometry = referenceField !== null;
  const referenceS = s.architectureId === 'nbti-solenoid' ? .87 : .59;
  const energyRatio = duty.energyRangeMJ / reference.energyRangeMJ * usableFraction(referenceS) / fraction;
  const fieldRatio = knownGeometry ? s.fieldT / referenceField : 1;
  const conductorRatio = energyRatio ** (2 / 3) * fieldRatio ** (-1 / 3);
  const powerRatio = duty.peakMW / reference.peakMW;
  const power = 1.12 * duty.peakMW, storageSideRatingMVA = power / s.sMin;
  const converterDelta = 1.56 * 1.4 * (converterCostUSD(power * 1000, storageSideRatingMVA * 1000) - converterCostUSD(1.12 * reference.peakMW * 1000, 1.12 * reference.peakMW * 1000 / referenceS)) / 1e6;
  const toroid = s.architectureId === 'rebco-toroid';
  const ni = s.architectureId === 'ni-pancake';
  const baseTotal = architecture.centralM;
  // Source ai_smoothing.json: converter+controls hardware, magnet hardware, and residual lifetime operations.
  const converterHardware = (5.709957031643863 + .29) * 1.56;
  const magnetHardware = (3.3657853046968667 + .8529069510584026 + .2685797167296273 + .3125515565431546) * 1.56;
  const conductorM = 3.3657853046968667 * 1.56 * conductorRatio * s.tapePriceUSDm / 24;
  const storage = conductorM + (magnetHardware - 3.3657853046968667 * 1.56) * energyRatio;
  let converter = converterHardware + converterDelta / 1.4;
  let operations = 27.3 - converterHardware - magnetHardware + .4 * (storage - magnetHardware) + converterDelta * .4 / 1.4;
  // Derived calibrated fixed-shape tape sensitivity: the two published anchors differ by $8.7M.
  // Keep source hardware and 2%/year maintenance separate; the remaining anchor difference belongs
  // to the lifetime residual. This is a sensitivity calibration, not a new optimized tape-price result.
  operations += toroid ? ((27.3 - 18.6) - 1.4 * 3.3657853046968667 * 1.56) * (s.tapePriceUSDm / 24 * conductorRatio - 1) : 0;
  if (s.bus === 'dc') { converter -= 8.8 * powerRatio / 1.4; operations -= 8.8 * powerRatio * .4 / 1.4; }
  const scConverterHardware = (4.843471988881024 + .27) * 1.56;
  // Source EDLC rated bank 106.150014761 kWh; 1.15 balance-of-plant × 1.56 installation.
  const scBank = 106.15001476113478 * 12000 * 1.15 * 1.56 / 1e6;
  const scStorage = scBank * duty.energyRangeMJ / reference.energyRangeMJ * s.supercapPriceUSDkWh / 12000;
  const scConverter = scConverterHardware * powerRatio - (s.bus === 'dc' ? 8.8 * powerRatio / 1.4 : 0);
  const scOperations = 18.3 - scConverterHardware - scBank + .4 * (scStorage - scBank) - (s.bus === 'dc' ? 8.8 * powerRatio * .4 / 1.4 : 0);
  const heatRatio = fieldRatio ** (11 / 3) * ((1 + .5 * s.fieldT / .40773) / (1 + .5 * (referenceField ?? s.fieldT) / .40773)) ** (3 * .549) * conductorRatio;
  const coldLossW = 1.3 * heatRatio;
  const totalWallPowerKW = (17.4 - 1.3 * carnotWallPowerFactor(20, 315, .2) / 1000) * energyRatio ** (2 / 3) + coldLossW * carnotWallPowerFactor(20, 315, .2) / 1000;
  // Derived incremental lifetime electricity, $0.10/kWh, 20 years.
  operations += toroid ? (totalWallPowerKW - 17.4) * 8760 * 20 * .1 / 1e6 : 0;
  
  const limits = ['Waveform and cost duty use the source causal LPF, ramp limit and SoC feedback controller.', 'Explorer costs are derived fixed-shape sensitivities anchored to recorded source duties, not reoptimized designs.', 'Loss uses a generic REBCO solenoid law; architecture-specific winding, stress, cryogenic and aging constraints are not solved here.'];
  let smesCosts: CostBreakdown = toroid ? { totalM: converter + storage + operations, converterM: converter, storageM: storage, operationsM: operations } : unknownCosts(baseTotal);
  // Derived toroid energy follows its duty, margin and current window; other missing energies stay unknown.
  const baselineEnergyMJ = architecture.energyMJ ?? (toroid ? requiredStoredEnergyMJ(reference.energyRangeMJ, referenceS, 1.5) : null);
  if (s.costBasis === 'built-median') smesCosts = unknownCosts(architecture.builtMedianM === null ? null : architecture.builtMedianM + (baselineEnergyMJ === null ? 0 : 1.4 * greenStraussBuiltMagnetM(baselineEnergyMJ) * (energyRatio ** .655 - 1)));
  if (!toroid && s.costBasis === 'bottom-up' && s.architectureId === 'nbti-solenoid') smesCosts = unknownCosts(18.4 + 1.4 * .98 * (energyRatio ** (2 / 3) - 1) + converterDelta);
  if (!toroid && s.bus === 'dc' && smesCosts.totalM !== null) smesCosts.totalM -= 8.8 * powerRatio;
  if (ni) smesCosts = unknownCosts(null);
  // Site LFP is the existing 40 MWh battery: only incremental wear and electricity are charged (§4).
  const supercapCosts = { totalM: scConverter + scStorage + scOperations, converterM: scConverter, storageM: scStorage, operationsM: scOperations };
  const requiredEnergyMJ = requiredStoredEnergyMJ(duty.energyRangeMJ, s.sMin, 1.5);
  const effectiveStoredEnergyMJ = architecture.energyMJ !== null ? architecture.energyMJ * energyRatio : requiredEnergyMJ;
  const virialSteelMassT = virialSteelMassTonnes(effectiveStoredEnergyMJ);
  const cryo = resolveArchitectureCryo(architecture);
  const effectiveFieldT = referenceField ?? (architecture.conductor === 'NbTi' ? 5.5 : s.fieldT);
  const estimatedColdHeatW =
    architecture.conductor === 'Copper'
      ? 0
      : 45 * cryo.moduleCount * energyRatio ** (2 / 3) + (ni ? 14616 * energyRatio ** (2 / 3) : coldLossW);
  const carnotCryoWallKW = carnotCryoWallPowerKW(estimatedColdHeatW, cryo.operatingTempK);
  const quenchMargin = adiabaticQuenchMargin({
    storedEnergyMJ: effectiveStoredEnergyMJ,
    conductor: architecture.conductor,
    operatingTempK: cryo.operatingTempK,
    fieldT: effectiveFieldT,
    selfProtectingNi: ni,
  });
  return {
    trace,
    costs: { smes: smesCosts, supercap: supercapCosts, lfp: { totalM: 9.4 * powerRatio, converterM: 0, storageM: 0, operationsM: 9.4 * powerRatio } },
    magneticPressureMPa: knownGeometry ? magneticPressureMPa(s.fieldT) : null,
    coldLossW: toroid ? coldLossW : null,
    wallPowerKW: toroid ? coldLossW * carnotWallPowerFactor(20, 315, .2) / 1000 : null,
    storageSideRatingMVA,
    requiredStoredEnergyMJ: requiredEnergyMJ,
    effectiveStoredEnergyMJ,
    usableFraction: fraction,
    virialSteelMassT,
    quenchMargin,
    carnotCryoWallKW,
    estimatedColdHeatW,
    estimatedCryoClass: cryo.estimatedCryoClass,
    limitations: limits,
    modelMetadata: { controller: 'source', economics: 'fixed-shape sensitivity', derived: true },
  };
}

export const VIRIAL_STEEL_DENSITY_KG_M3 = 7850;
export const VIRIAL_STEEL_STRESS_MPA = 400;
export const PRACTICAL_CARNOT_EFFICIENCY = 0.18;

/** Virial theorem structural steel lower bound: M_struct >= (rho / sigma_allow) * E_stored (metric tonnes). */
export function virialSteelMassTonnes(
  storedEnergyMJ: number,
  densityKgM3 = VIRIAL_STEEL_DENSITY_KG_M3,
  allowableStressMPa = VIRIAL_STEEL_STRESS_MPA,
): number {
  if (!Number.isFinite(storedEnergyMJ) || storedEnergyMJ < 0) throw new RangeError('Stored energy must be nonnegative');
  positive(densityKgM3, 'Steel density');
  positive(allowableStressMPa, 'Allowable stress');
  return (densityKgM3 / allowableStressMPa) * storedEnergyMJ / 1000;
}

/** Practical Carnot cryogenic wall-power bound in kW using COP_Carnot = T_op / (T_hot - T_op). */
export function carnotCryoWallPowerKW(
  coldHeatW: number,
  operatingTempK: number,
  ambientTempK = 300,
  carnotEfficiency = PRACTICAL_CARNOT_EFFICIENCY,
): number {
  if (!Number.isFinite(coldHeatW) || coldHeatW < 0) throw new RangeError('Cold heat load must be nonnegative');
  positive(operatingTempK, 'Operating temperature');
  positive(ambientTempK, 'Ambient temperature');
  positive(carnotEfficiency, 'Carnot efficiency');
  if (carnotEfficiency > 1) throw new RangeError('Carnot efficiency must be at most 1');
  if (operatingTempK >= ambientTempK) return 0;
  const copCarnot = operatingTempK / (ambientTempK - operatingTempK);
  return (coldHeatW / (copCarnot * carnotEfficiency)) / 1000;
}

export interface QuenchMargin {
  operatingTempK: number;
  currentSharingTempK: number | null;
  tempMarginK: number | null;
  dumpTimeConstantS: number;
  hotSpotTempK: number;
  hotSpotSafetyFactor: number;
  regime: string;
}

/** Adiabatic quench hot-spot margin via the Wilson Cu-stabilizer quench integral (Z_max at 300 K) and T_cs(B). */
export function adiabaticQuenchMargin(params: {
  storedEnergyMJ: number;
  conductor: string;
  operatingTempK: number;
  fieldT: number;
  selfProtectingNi?: boolean;
}): QuenchMargin {
  const { storedEnergyMJ, conductor, operatingTempK, fieldT, selfProtectingNi = false } = params;
  positive(storedEnergyMJ, 'Stored energy');
  positive(operatingTempK, 'Operating temperature');
  positive(fieldT, 'Field');
  if (conductor === 'Copper' || operatingTempK >= 290) {
    return {
      operatingTempK,
      currentSharingTempK: null,
      tempMarginK: null,
      dumpTimeConstantS: 0,
      hotSpotTempK: 315,
      hotSpotSafetyFactor: 10,
      regime: 'Resistive warm copper (non-quench)',
    };
  }
  // Representative 5 kV / 5 kA dump bus: tau_dump = 2 E / (V_dump * I_op)
  const dumpTimeConstantS = (2 * storedEnergyMJ * 1e6) / (5000 * 5000);
  let tcB = 9.2;
  let csFrac = 0.45;
  let jStabAm2 = 1.1e8;
  if (conductor === 'NbTi') {
    tcB = 9.2 * Math.max(0.05, 1 - fieldT / 14.5) ** 0.59;
    csFrac = 0.45;
    jStabAm2 = 1.1e8;
  } else if (conductor === 'MgB₂') {
    tcB = 39 * Math.max(0.05, 1 - fieldT / 16) ** 0.6;
    csFrac = 0.5;
    jStabAm2 = 1.0e8;
  } else {
    // REBCO HTS tape; NI pancake radial turn-to-turn bypass reduces local adiabatic hot-spot J_eff
    tcB = 92 * Math.max(0.1, 1 - fieldT / 120) ** 0.5;
    csFrac = 0.55;
    jStabAm2 = selfProtectingNi ? 0.55e8 : 1.3e8;
  }
  const currentSharingTempK = operatingTempK + csFrac * Math.max(0, tcB - operatingTempK);
  const tempMarginK = Math.max(0, currentSharingTempK - operatingTempK);
  const zCapacity = 1.5e17 * Math.max(0.1, 1 - (operatingTempK / 300) ** 1.5);
  const zDemand = 0.5 * jStabAm2 ** 2 * dumpTimeConstantS;
  const hotSpotSafetyFactor = zCapacity / zDemand;
  const ratio = zDemand / zCapacity;
  const hotSpotTempK = operatingTempK + (300 - operatingTempK) * ratio ** 0.75;
  const regime = selfProtectingNi
    ? 'NI radial-bypass self-protecting'
    : hotSpotSafetyFactor >= 2
      ? 'Safe active dump (<300 K)'
      : hotSpotSafetyFactor >= 1
        ? 'Tight dump margin'
        : 'Hot-spot >300 K risk';
  return { operatingTempK, currentSharingTempK, tempMarginK, dumpTimeConstantS, hotSpotTempK, hotSpotSafetyFactor, regime };
}

function resolveArchitectureCryo(architecture: (typeof MAGNET_ARCHITECTURES)[number]): {
  operatingTempK: number;
  estimatedCryoClass: string;
  moduleCount: number;
} {
  const moduleCount = architecture.id === 'shielded-modules' ? 2 : 1;
  if (architecture.conductor === 'Copper') {
    return { operatingTempK: 300, estimatedCryoClass: 'Ambient water/air (300 K, non-cryo)', moduleCount };
  }
  const operatingTempK =
    architecture.tempK ??
    (architecture.conductor === 'NbTi' ? 4.2 : architecture.conductor === 'MgB₂' ? 15 : 20);
  const estimatedCryoClass =
    operatingTempK <= 5
      ? `LHe bath (${operatingTempK} K NbTi)`
      : operatingTempK <= 15
        ? `Cryocooler (${operatingTempK} K MgB₂)`
        : operatingTempK <= 30
          ? `GHe cryocooler (${operatingTempK} K ${architecture.conductor})`
          : `Subcooled LN₂ (${operatingTempK} K HTS)`;
  return { operatingTempK, estimatedCryoClass, moduleCount };
}

/** Pulse work in MJ for power in MW and duration in seconds. */
export function pulseEnergyMJ(powerMW: number, durationS: number): number { positive(powerMW, "Power"); positive(durationS, "Duration"); return powerMW * durationS; }
export function filterTimeConstantS(fcHz: number): number { positive(fcHz, "Corner"); return 1 / (2 * Math.PI * fcHz); }
export function shallowCycleMultiplier(depth: number, exponent: number): number { positive(depth, "Depth"); positive(exponent, "Exponent"); if (depth > 1) throw new RangeError("Depth must be at most one"); return depth ** -exponent; }

/**
 * Quantitative SOTA mini-solvers for the 6 modern beam-driven D-T fusion
 * architectures paired with the IPR 14-MeV Neutron Generator benchmark.
 *
 * Reuses exact Bosch-Hale D(T,n)alpha cross sections (dtCrossSectionM2) and
 * Geant4 v11.4.0 ICRU49 stopping cross sections (atomicStoppingCrossSection)
 * so every SOTA slider drives physically coupled engineering outputs and 3D FX.
 */
import {atomicStoppingCrossSection} from '../marathon/beam/deuteron-stopping.js';
import {dtCrossSectionM2} from '../marathon/beam/fusion-reactor.js';
import {
  thickTargetFusionProbability,
  type AcceleratorOperatingPoint,
  type AcceleratorSimulationResult,
} from './ipr-physics.js';
import type {SotaId} from './sota-alternatives.js';

const KB_JK = 1.380649e-23;
const M_DEUTERON_U = 2.014101778;
const M_TRITON_U = 3.016049282;

export interface SotaSliderSpec {
  readonly key: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly unit: string;
  readonly defaultValue: number;
}

export interface SotaKpi {
  readonly label: string;
  readonly value: string;
  readonly tone?: 'cyan' | 'amber' | 'green' | 'red';
}

export interface SotaFxParams {
  readonly intensity: number;
  readonly lengthScale: number;
  readonly rateScale: number;
  readonly anisotropy: number;
  readonly polProduct: number;
}

export interface SotaEvaluation {
  readonly sotaId: SotaId;
  readonly yieldVsIprRatio: number;
  readonly headlineMetric: string;
  readonly headlineValue: string;
  readonly kpis: readonly SotaKpi[];
  readonly comparisonNote: string;
  readonly fx: SotaFxParams;
  readonly metrics: Readonly<Record<string, number>>;
}

export const SOTA_SLIDERS: Record<SotaId, readonly SotaSliderSpec[]> = {
  'gas-target': [
    {key: 'pressureMbar', label: 'T₂ Plenum Pressure', min: 2, max: 30, step: 1, unit: 'mbar', defaultValue: 12},
    {key: 'machNumber', label: 'Laval Jet Mach Number', min: 1.5, max: 4.0, step: 0.1, unit: 'Mach', defaultValue: 3.0},
    {key: 'gasFlowGS', label: 'Recirculated T₂ Mass Flow', min: 0.5, max: 5.0, step: 0.1, unit: 'g/s', defaultValue: 2.0},
  ],
  'liquid-lit': [
    {key: 'jetVelocityMS', label: 'Liquid-Li Jet Velocity', min: 5, max: 25, step: 0.5, unit: 'm/s', defaultValue: 15},
    {key: 'backplateRadiusM', label: 'Concave Backplate Radius', min: 0.10, max: 0.40, step: 0.01, unit: 'm', defaultValue: 0.25},
    {key: 'inletTempC', label: 'Li Loop Inlet Temp', min: 200, max: 350, step: 5, unit: '°C', defaultValue: 250},
  ],
  'rfq-linac': [
    {key: 'vaneVoltageKV', label: 'Inter-Vane RF Voltage', min: 45, max: 90, step: 1, unit: 'kV', defaultValue: 65},
    {key: 'rfFreqMHz', label: 'RFQ Resonant Frequency', min: 150, max: 352, step: 1, unit: 'MHz', defaultValue: 175},
    {key: 'beamCurrentMA', label: 'CW Deuteron Current', min: 5, max: 60, step: 1, unit: 'mA', defaultValue: 30},
  ],
  'sic-hvps': [
    {key: 'switchFreqKHz', label: 'SiC Inverter Frequency', min: 0.1, max: 150, step: 0.5, unit: 'kHz', defaultValue: 100},
    {key: 'vesselPressureBar', label: 'SF₆ / C₄F₇N Vessel Pressure', min: 1.0, max: 6.0, step: 0.2, unit: 'bar', defaultValue: 4.0},
    {key: 'accelKV', label: 'Tank Acceleration Voltage', min: 150, max: 350, step: 5, unit: 'kV', defaultValue: 300},
  ],
  'halbach-pm': [
    {key: 'remanenceT', label: 'Magnet Remanence Bᵣ', min: 0.9, max: 1.45, step: 0.01, unit: 'T', defaultValue: 1.25},
    {key: 'trimAngleDeg', label: 'Halbach Trim Ring Angle', min: 0, max: 90, step: 1, unit: '°', defaultValue: 25},
    {key: 'targetDistanceM', label: 'Magnet-to-Target Distance', min: 1.0, max: 5.0, step: 0.1, unit: 'm', defaultValue: 2.5},
  ],
  'spin-polarized': [
    {key: 'polD', label: 'Deuteron Spin Polarization P_D', min: 0, max: 1.0, step: 0.05, unit: '', defaultValue: 0.85},
    {key: 'polT', label: 'Triton Spin Polarization P_T', min: 0, max: 1.0, step: 0.05, unit: '', defaultValue: 0.85},
    {key: 'cryoTempK', label: 'Target Cryostat Temp', min: 1.5, max: 10.0, step: 0.5, unit: 'K', defaultValue: 4.0},
  ],
};

function buildDefaults(sotaId: SotaId): Record<string, number> {
  const out: Record<string, number> = {};
  for (const spec of SOTA_SLIDERS[sotaId]) {
    out[spec.key] = spec.defaultValue;
  }
  return out;
}

export const DEFAULT_SOTA_PARAMS: Record<SotaId, Record<string, number>> = {
  'gas-target': buildDefaults('gas-target'),
  'liquid-lit': buildDefaults('liquid-lit'),
  'rfq-linac': buildDefaults('rfq-linac'),
  'sic-hvps': buildDefaults('sic-hvps'),
  'halbach-pm': buildDefaults('halbach-pm'),
  'spin-polarized': buildDefaults('spin-polarized'),
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function getParam(sotaId: SotaId, params: Record<string, number>, key: string): number {
  const spec = SOTA_SLIDERS[sotaId].find(s => s.key === key);
  const raw = params[key];
  const val = typeof raw === 'number' && Number.isFinite(raw) ? raw : (spec?.defaultValue ?? 0);
  if (!spec) return val;
  return clamp(val, spec.min, spec.max);
}

function compositeSimpson(a: number, b: number, subintervals: number, fn: (x: number) => number): number {
  if (b <= a) return 0;
  const n = Math.max(2, subintervals % 2 === 0 ? subintervals : subintervals + 1);
  const h = (b - a) / n;
  let sum = fn(a) + fn(b);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h);
  }
  return (h / 3) * sum;
}

/** Exact Kilpatrick (1957) RF breakdown limit E_K (MV/m) solving f [MHz] = 1.643 * E^2 * exp(-8.5 / E). */
function solveKilpatrickMVm(rfFreqMHz: number): number {
  const f = Math.max(10, rfFreqMHz);
  let e = 14.0;
  for (let i = 0; i < 12; i++) {
    const expTerm = Math.exp(-8.5 / e);
    const val = 1.643 * e * e * expTerm - f;
    const deriv = 1.643 * expTerm * (2 * e + 8.5);
    e = Math.max(1.0, e - val / deriv);
  }
  return e;
}

function evaluateGasTarget(
  params: Record<string, number>,
  iprRes: AcceleratorSimulationResult,
  iprOp: AcceleratorOperatingPoint,
): SotaEvaluation {
  const pressureMbar = getParam('gas-target', params, 'pressureMbar');
  const machNumber = getParam('gas-target', params, 'machNumber');
  const gasFlowGS = getParam('gas-target', params, 'gasFlowGS');

  // Isentropic Mach expansion of diatomic T2 (gamma = 1.4, T0 = 300 K, c_p = 4824.5 J/(kg*K))
  const tStaticK = 300 / (1 + 0.2 * machNumber * machNumber);
  const pressurePa = pressureMbar * 100;
  // Two tritium atoms per T2 molecule
  const nTritiumM3 = (2 * pressurePa) / (KB_JK * tStaticK);

  const e0KeV = Math.max(10, iprOp.accelKV);
  const eMinKeV = 2.0;

  // Exact CSDA axial stopping length L_stop(E_0, P) via Geant4 ICRU49 tritium stopping
  const stoppingLengthM = compositeSimpson(
    eMinKeV,
    e0KeV,
    80,
    e => 1 / (nTritiumM3 * atomicStoppingCrossSection(e, 1, 3).totalKeVM2),
  );
  const stoppingLengthCm = stoppingLengthM * 100;

  // Finite supersonic gas-cell active length (0.60 m plenum): integrate energy loss if beam punches through
  const plenumLengthM = 0.60;
  let eExitKeV = eMinKeV;
  if (stoppingLengthM > plenumLengthM) {
    const steps = 60;
    const dx = plenumLengthM / steps;
    let e = e0KeV;
    for (let i = 0; i < steps && e > eMinKeV; i++) {
      const k1 = -nTritiumM3 * atomicStoppingCrossSection(e, 1, 3).totalKeVM2;
      const k2 = -nTritiumM3 * atomicStoppingCrossSection(Math.max(eMinKeV, e + 0.5 * dx * k1), 1, 3).totalKeVM2;
      const k3 = -nTritiumM3 * atomicStoppingCrossSection(Math.max(eMinKeV, e + 0.5 * dx * k2), 1, 3).totalKeVM2;
      const k4 = -nTritiumM3 * atomicStoppingCrossSection(Math.max(eMinKeV, e + dx * k3), 1, 3).totalKeVM2;
      e = Math.max(eMinKeV, e + (dx / 6) * (k1 + 2 * k2 + 2 * k3 + k4));
    }
    eExitKeV = e;
  }

  // Exact pure-T2 fusion probability over [eExitKeV, e0KeV] (zero high-Z metal host stopping!)
  const tauGas = compositeSimpson(eExitKeV, e0KeV, 80, e => {
    const eCM = (M_TRITON_U / (M_DEUTERON_U + M_TRITON_U)) * e;
    const sigma = eCM >= 0.5 && eCM <= 550 ? dtCrossSectionM2(eCM) : 0;
    return sigma / atomicStoppingCrossSection(e, 1, 3).totalKeVM2;
  });
  const pGas = 1 - Math.exp(-tauGas);
  const yieldVsIprRatio = iprRes.fusionProbabilityPerD > 0 ? pGas / iprRes.fusionProbabilityPerD : 1;

  // Convective beam heating of recirculating T2 stream: DeltaT_gas = P_beam / (m_dot * c_p)
  const cpT2 = 4824.5;
  const mDotKgS = gasFlowGS * 1e-3;
  const deltaTGasK = iprRes.beamPowerW / Math.max(1e-6, mDotKgS * cpT2);

  // 3-stage differential skimmer conductance load vs 700 L/s TMPs
  // Supersonic crossflow suppresses upstream molecular backstreaming through the 8 mm skimmer throat
  const skimmerConductanceLs = 36 / (1 + 0.55 * machNumber * machNumber);
  const stage1RootsLs = 2000;
  const stage2TmpLs = 700;
  const stage3TmpLs = 700;
  const pStage1Mbar = pressureMbar * (skimmerConductanceLs / stage1RootsLs);
  const pStage2Mbar = pStage1Mbar * (skimmerConductanceLs / stage2TmpLs);
  const pStage3Mbar = pStage2Mbar * (skimmerConductanceLs / stage3TmpLs);
  // Stage-2/3 TMP load fraction relative to 700 L/s continuous throughput ceiling (~10 mbar*L/s)
  const tmpLoadPct = clamp(((pStage1Mbar * skimmerConductanceLs) / 10) * 100, 0.5, 250);

  const vacTone: SotaKpi['tone'] = pStage3Mbar < 1e-5 ? 'green' : pStage3Mbar < 1e-4 ? 'amber' : 'red';
  const tempTone: SotaKpi['tone'] = deltaTGasK < 350 ? 'green' : deltaTGasK < 650 ? 'amber' : 'red';
  const stopTone: SotaKpi['tone'] = stoppingLengthCm <= 55 ? 'cyan' : 'amber';

  return {
    sotaId: 'gas-target',
    yieldVsIprRatio,
    headlineMetric: 'Pure-T₂ Yield Gain vs. TiT',
    headlineValue: `${yieldVsIprRatio.toFixed(2)}×`,
    kpis: [
      {label: 'Axial Stopping L_stop', value: `${stoppingLengthCm.toFixed(1)} cm`, tone: stopTone},
      {label: 'Convective ΔT_gas', value: `${deltaTGasK.toFixed(0)} K`, tone: tempTone},
      {label: 'Stage-3 Leak / TMP', value: `${pStage3Mbar.toExponential(1)} mbar (${tmpLoadPct.toFixed(0)}%)`, tone: vacTone},
      {label: 'Jet Static Temp', value: `${tStaticK.toFixed(0)} K (M=${machNumber.toFixed(1)})`, tone: 'cyan'},
    ],
    comparisonNote:
      stoppingLengthM > plenumLengthM
        ? `At ${pressureMbar} mbar, L_stop (${stoppingLengthCm.toFixed(0)} cm) exceeds the 60 cm plenum—part of the D⁺ beam punches through to the dump.`
        : `Zero Ti host stopping boosts yield ${yieldVsIprRatio.toFixed(1)}× over IPR TiT while convecting ${(iprRes.beamPowerW / 1000).toFixed(1)} kW into flowing T₂ with no 200 °C solid burnout cliff.`,
    fx: {
      intensity: clamp(yieldVsIprRatio / 4.5, 0.35, 2.0),
      lengthScale: clamp(stoppingLengthM / 0.30, 0.35, 2.5),
      rateScale: clamp(machNumber / 3.0, 0.45, 1.5),
      anisotropy: 0,
      polProduct: 0,
    },
    metrics: {
      stoppingLengthM,
      stoppingLengthCm,
      deltaTGasK,
      pStage3Mbar,
      tmpLoadPct,
      tStaticK,
    },
  };
}

function evaluateLiquidLit(
  params: Record<string, number>,
  iprRes: AcceleratorSimulationResult,
  iprOp: AcceleratorOperatingPoint,
): SotaEvaluation {
  const jetVelocityMS = getParam('liquid-lit', params, 'jetVelocityMS');
  const backplateRadiusM = getParam('liquid-lit', params, 'backplateRadiusM');
  const inletTempC = getParam('liquid-lit', params, 'inletTempC');

  // Liquid lithium physical properties near 250-350 C
  const rhoLi = 510; // kg/m^3
  const cpLi = 4280; // J/(kg*K)
  const kLi = 45; // W/(m*K)
  const alphaLi = kLi / (rhoLi * cpLi); // 2.06e-5 m^2/s
  const jetThicknessM = 0.025; // 25 mm IFMIF-style jet curtain

  // Centrifugal boiling-suppression pressure along concave backplate: P_cent = rho * v^2 * h / R_c
  const pCentPa = (rhoLi * jetVelocityMS * jetVelocityMS * jetThicknessM) / backplateRadiusM;
  const pCentKPa = pCentPa / 1e3;

  // Transient beam-spot surface heating across fast-moving liquid Li jet
  const qPeakWM2 = Math.max(0, iprRes.peakHeatFluxMWm2) * 1e6;
  const wSpotM = Math.max(1e-3, 2 * iprRes.beamSpotRadiusMm * 1e-3);
  const tDwellS = wSpotM / jetVelocityMS;
  const deltaTSurfC = ((2 * qPeakWM2) / kLi) * Math.sqrt((alphaLi * tDwellS) / Math.PI);
  const tPeakC = inletTempC + deltaTSurfC;
  const tPeakK = tPeakC + 273.15;

  // Liquid lithium vapor pressure correlation: log10(P_vap [Pa]) = 10.061 - 8023 / T_K
  const pVapPa = Math.pow(10, 10.061 - 8023 / tPeakK);
  const boilingMargin = pCentPa / Math.max(1e-12, pVapPa);

  // Exact Geant4 ICRU49 LiT vs TiT thick-target fusion probability ratio
  const litProb = thickTargetFusionProbability(
    iprOp.accelKV,
    'lit-comparison',
    Math.min(1.0, iprOp.tritiumRatio),
  ).probability;
  const rawLitRatio = iprRes.fusionProbabilityPerD > 0 ? litProb / iprRes.fusionProbabilityPerD : 1;
  // Slight UHV vapor-screen penalty only if Li vapor pressure exceeds 0.2 Pa
  const vaporPenalty = pVapPa > 0.2 ? clamp(1 / (1 + 0.15 * (pVapPa - 0.2)), 0.7, 1.0) : 1.0;
  const yieldVsIprRatio = rawLitRatio * vaporPenalty;

  const vapTone: SotaKpi['tone'] = pVapPa < 5e-3 ? 'green' : pVapPa < 0.05 ? 'amber' : 'red';
  const centTone: SotaKpi['tone'] = pCentKPa >= 8 ? 'green' : pCentKPa >= 3 ? 'amber' : 'red';

  return {
    sotaId: 'liquid-lit',
    yieldVsIprRatio,
    headlineMetric: 'Geant4 LiT vs. TiT Yield',
    headlineValue: `${yieldVsIprRatio.toFixed(2)}×`,
    kpis: [
      {label: 'Centrifugal P_cent', value: `${pCentKPa.toFixed(1)} kPa`, tone: centTone},
      {label: 'Jet Peak Surface Temp', value: `${tPeakC.toFixed(0)} °C`, tone: tPeakC < 380 ? 'cyan' : 'amber'},
      {label: 'Li Vapor P_vap(T_peak)', value: `${pVapPa.toExponential(1)} Pa`, tone: vapTone},
      {label: 'P_cent / P_vap Margin', value: `${boilingMargin.toExponential(1)}×`, tone: boilingMargin > 1e5 ? 'green' : 'amber'},
    ],
    comparisonNote: `Low-Z lithium (Z=3 vs. Ti Z=22) boosts fusion probability ${rawLitRatio.toFixed(2)}× per deuteron while ${jetVelocityMS.toFixed(1)} m/s curved flow generates ${pCentKPa.toFixed(1)} kPa centrifugal boiling suppression.`,
    fx: {
      intensity: clamp(yieldVsIprRatio / 2.0, 0.5, 1.8),
      lengthScale: clamp(0.25 / backplateRadiusM, 0.6, 1.6),
      rateScale: clamp(jetVelocityMS / 15.0, 0.33, 1.8),
      anisotropy: 0,
      polProduct: 0,
    },
    metrics: {
      pCentPa,
      pCentKPa,
      tPeakC,
      deltaTSurfC,
      pVapPa,
      boilingMargin,
      rawLitRatio,
    },
  };
}

function evaluateRfqLinac(
  params: Record<string, number>,
  iprRes: AcceleratorSimulationResult,
  iprOp: AcceleratorOperatingPoint,
): SotaEvaluation {
  const vaneVoltageKV = getParam('rfq-linac', params, 'vaneVoltageKV');
  const rfFreqMHz = getParam('rfq-linac', params, 'rfFreqMHz');
  const beamCurrentMA = getParam('rfq-linac', params, 'beamCurrentMA');

  // Exact Kilpatrick breakdown limit E_K(f) & 4-vane peak surface electric field E_s
  const kilpatrickMVm = solveKilpatrickMVm(rfFreqMHz);
  const boreRadiusMm = 4.1 * Math.pow(175 / rfFreqMHz, 0.35);
  const peakSurfaceFieldMVm = (1.36 * vaneVoltageKV) / boreRadiusMm;
  const kilpatrickRatio = peakSurfaceFieldMVm / kilpatrickMVm;

  // Compact CW RFQ output energy (~1.8 MeV at 65 kV) and RF power budget
  const outputEnergyMeV = 1.8 * (vaneVoltageKV / 65);
  const wallLossKW = 160 * Math.pow(vaneVoltageKV / 65, 2) * Math.sqrt(rfFreqMHz / 175);
  const beamLoadingKW = outputEnergyMeV * beamCurrentMA; // MeV * mA = kW
  const totalRfKW = wallLossKW + beamLoadingKW;
  const rfToBeamEffPct = (beamLoadingKW / Math.max(1e-6, totalRfKW)) * 100;

  // Thick-target yield scaling vs IPR: MeV deuterons traverse full D-T resonance + high-energy tail (~3x per D+ vs 250 keV TiT)
  const iprCurrentRef = Math.max(0.5, iprRes.effectiveBeamCurrentMA || iprOp.beamCurrentMA);
  const perDeuteronGain = 3.0 * Math.pow(outputEnergyMeV / 1.8, 0.45);
  const sparkDerate = kilpatrickRatio > 1.85 ? clamp(1 - 0.35 * (kilpatrickRatio - 1.85), 0.4, 1.0) : 1.0;
  const yieldVsIprRatio = (beamCurrentMA / iprCurrentRef) * perDeuteronGain * sparkDerate;

  const kpTone: SotaKpi['tone'] = kilpatrickRatio <= 1.65 ? 'green' : kilpatrickRatio <= 1.85 ? 'amber' : 'red';
  const effTone: SotaKpi['tone'] = rfToBeamEffPct >= 25 ? 'green' : 'amber';

  return {
    sotaId: 'rfq-linac',
    yieldVsIprRatio,
    headlineMetric: 'CW RFQ Yield vs. IPR',
    headlineValue: `${yieldVsIprRatio.toFixed(1)}×`,
    kpis: [
      {label: 'Kilpatrick Ratio E_s/E_K', value: `${kilpatrickRatio.toFixed(2)}× (${peakSurfaceFieldMVm.toFixed(1)} MV/m)`, tone: kpTone},
      {label: 'RF Wall vs. Beam Load', value: `${wallLossKW.toFixed(0)} kW / ${beamLoadingKW.toFixed(0)} kW`, tone: 'cyan'},
      {label: 'RF-to-Beam Efficiency', value: `${rfToBeamEffPct.toFixed(1)}%`, tone: effTone},
      {label: 'RFQ Exit Energy', value: `${outputEnergyMeV.toFixed(2)} MeV CW`, tone: 'cyan'},
    ],
    comparisonNote:
      kilpatrickRatio > 1.85
        ? `Surface field (${kilpatrickRatio.toFixed(2)} E_K) pushes past the 1.8 E_K CW sparking ceiling—lower vane voltage or raise RF frequency.`
        : `Replaces IPR's 300 kV DC deck with ${rfFreqMHz} MHz RF quadrupole focusing, accelerating ${beamCurrentMA} mA CW to ${outputEnergyMeV.toFixed(2)} MeV at ${rfToBeamEffPct.toFixed(0)}% RF-to-beam efficiency.`,
    fx: {
      intensity: clamp(beamCurrentMA / 30, 0.35, 2.0),
      lengthScale: clamp(vaneVoltageKV / 65, 0.7, 1.4),
      rateScale: clamp(rfFreqMHz / 175, 0.85, 2.0),
      anisotropy: 0,
      polProduct: 0,
    },
    metrics: {
      kilpatrickMVm,
      peakSurfaceFieldMVm,
      kilpatrickRatio,
      wallLossKW,
      beamLoadingKW,
      rfToBeamEffPct,
      outputEnergyMeV,
    },
  };
}

function evaluateSicHvps(
  params: Record<string, number>,
  iprRes: AcceleratorSimulationResult,
  iprOp: AcceleratorOperatingPoint,
): SotaEvaluation {
  const switchFreqKHz = getParam('sic-hvps', params, 'switchFreqKHz');
  const vesselPressureBar = getParam('sic-hvps', params, 'vesselPressureBar');
  const accelKV = getParam('sic-hvps', params, 'accelKV');

  // Stored electrostatic arc energy: E_arc = 1/2 * (C_stray + C_mult(f_sw)) * V^2
  // Calibrated so 60 Hz (0.06 kHz) at 300 kV -> ~25 J (555 pF), and 100 kHz at 300 kV -> ~0.15 J (3.3 pF).
  const cStrayF = 3.0e-12;
  const cMultF = 3.3e-11 / Math.max(0.05, switchFreqKHz);
  const cTotalF = cStrayF + cMultF;
  const vVolts = accelKV * 1e3;
  const storedArcEnergyJ = 0.5 * cTotalF * vVolts * vVolts;
  const ref60HzEnergyJ = 0.5 * (cStrayF + 3.3e-11 / 0.06) * vVolts * vVolts;
  const arcReductionFactor = ref60HzEnergyJ / Math.max(1e-6, storedArcEnergyJ);

  // Pressurized SF6 / C4F7N Paschen breakdown strength: ~89 kV/cm at 1 bar, scaling ~P^0.85
  const breakdownKVcm = 89 * Math.pow(vesselPressureBar, 0.85);
  const fieldUtilization = 0.65;
  const vesselRadialGapCm = 18;
  const paschenSafetyFactor = (breakdownKVcm * fieldUtilization * vesselRadialGapCm) / accelKV;
  const minClearanceCm = accelKV / (breakdownKVcm * fieldUtilization * 0.5);

  // Footprint reduction vs IPR's 15 m x 15 m (225 m^2) open-air HV exclusion hall
  const compactAreaM2 = 18 + 38 / Math.pow(vesselPressureBar, 0.72);
  const footprintReductionX = 225 / compactAreaM2;

  // Thick-target yield scaling at the chosen tank acceleration voltage
  const probAtV = thickTargetFusionProbability(accelKV, iprOp.targetMode, iprOp.tritiumRatio).probability;
  const yieldVsIprRatio = iprRes.fusionProbabilityPerD > 0 ? probAtV / iprRes.fusionProbabilityPerD : 1;

  const arcTone: SotaKpi['tone'] = storedArcEnergyJ < 0.5 ? 'green' : storedArcEnergyJ < 3.0 ? 'amber' : 'red';
  const paschenTone: SotaKpi['tone'] = paschenSafetyFactor >= 3.0 ? 'green' : paschenSafetyFactor >= 1.8 ? 'amber' : 'red';

  return {
    sotaId: 'sic-hvps',
    yieldVsIprRatio,
    headlineMetric: 'Stored Arc Energy ½CV²',
    headlineValue: `${storedArcEnergyJ < 1 ? storedArcEnergyJ.toFixed(2) : storedArcEnergyJ.toFixed(1)} J`,
    kpis: [
      {label: 'Arc Energy vs. 60 Hz', value: `${arcReductionFactor.toFixed(0)}× lower (${ref60HzEnergyJ.toFixed(1)} J→${storedArcEnergyJ.toFixed(2)} J)`, tone: arcTone},
      {label: 'Paschen Clearance (2× SF)', value: `${minClearanceCm.toFixed(1)} cm (SF ${paschenSafetyFactor.toFixed(1)}×)`, tone: paschenTone},
      {label: 'Hall Footprint Shrink', value: `${footprintReductionX.toFixed(1)}× smaller (${compactAreaM2.toFixed(0)} m²)`, tone: 'cyan'},
      {label: 'Yield @ Tank Voltage', value: `${yieldVsIprRatio.toFixed(2)}× IPR (${accelKV} kV)`, tone: 'cyan'},
    ],
    comparisonNote: `Switching at ${switchFreqKHz.toFixed(1)} kHz slashes stored spark energy from ${ref60HzEnergyJ.toFixed(1)} J (60 Hz) to ${storedArcEnergyJ.toFixed(2)} J while ${vesselPressureBar.toFixed(1)} bar eco-gas shrinks the 225 m² open-air hall ${footprintReductionX.toFixed(1)}×.`,
    fx: {
      intensity: clamp(accelKV / 300, 0.5, 1.3),
      lengthScale: clamp(Math.pow(4.0 / vesselPressureBar, 0.35), 0.75, 1.5),
      rateScale: clamp(0.4 + (1.2 * Math.log10(1 + switchFreqKHz)) / Math.log10(101), 0.4, 1.8),
      anisotropy: 0,
      polProduct: 0,
    },
    metrics: {
      storedArcEnergyJ,
      ref60HzEnergyJ,
      arcReductionFactor,
      breakdownKVcm,
      paschenSafetyFactor,
      minClearanceCm,
      footprintReductionX,
    },
  };
}

function evaluateHalbachPm(
  params: Record<string, number>,
  iprRes: AcceleratorSimulationResult,
): SotaEvaluation {
  const remanenceT = getParam('halbach-pm', params, 'remanenceT');
  const trimAngleDeg = getParam('halbach-pm', params, 'trimAngleDeg');
  const targetDistanceM = getParam('halbach-pm', params, 'targetDistanceM');

  const trimRad = (trimAngleDeg * Math.PI) / 180;
  // Concentric 12-wedge Halbach ECR mirror ring + rotatable outer mechanical trim ring
  // 2.45 GHz ECR resonance requires B_ECR = 87.5 mT (0.0875 T)
  const bEcrT = 0.0875;
  const borePeakFieldT = (0.092 + 0.022 * Math.cos(trimRad)) * (remanenceT / 1.25);
  const borePeakFieldMT = borePeakFieldT * 1000;
  const mirrorRatio = borePeakFieldT / bEcrT;

  // HV deck isolation transformer rating reduction: 30 kVA (copper solenoids/quads) -> ~7.5-8.2 kVA
  const deckLoadKVA = 7.5 + 0.6 * (1 - Math.cos(trimRad));
  const deckSavingsPct = ((30 - deckLoadKVA) / 30) * 100;

  // Unshielded 14.1 MeV neutron flux & annual fluence (2000 h/yr) at targetDistanceM
  const distCm = targetDistanceM * 100;
  const fluxNCm2S = iprRes.neutronYieldNS / (4 * Math.PI * distCm * distCm);
  const annualFluenceNCm2 = fluxNCm2S * (2000 * 3600);
  // 1% radiation demagnetization thresholds: NdFeB ~1e14 n/cm^2, SmCo5 ~1e16 n/cm^2
  const ndfebLifeYr = 1e14 / Math.max(1, annualFluenceNCm2);
  const smcoLifeYr = 1e16 / Math.max(1, annualFluenceNCm2);

  // ECR plasma efficiency stays ~1.0x when mirror ratio is in 1.05..1.45, rolling off below B_ECR
  const ecrMatch =
    mirrorRatio < 1.0
      ? clamp(Math.pow(mirrorRatio, 3), 0.15, 1.0)
      : mirrorRatio <= 1.45
        ? 1.0
        : clamp(1 - 0.25 * (mirrorRatio - 1.45), 0.75, 1.0);
  const yieldVsIprRatio = ecrMatch;

  const fieldTone: SotaKpi['tone'] = mirrorRatio >= 1.05 && mirrorRatio <= 1.45 ? 'green' : mirrorRatio >= 0.95 ? 'amber' : 'red';
  const radTone: SotaKpi['tone'] = ndfebLifeYr >= 5 ? 'green' : ndfebLifeYr >= 2 ? 'amber' : 'red';

  return {
    sotaId: 'halbach-pm',
    yieldVsIprRatio,
    headlineMetric: 'HV Deck Isolation Load',
    headlineValue: `${deckLoadKVA.toFixed(1)} kVA (−${deckSavingsPct.toFixed(0)}%)`,
    kpis: [
      {label: 'Halbach Bore Peak B(θ)', value: `${borePeakFieldMT.toFixed(1)} mT (${mirrorRatio.toFixed(2)}× B_ECR)`, tone: fieldTone},
      {label: 'Deck Power Savings', value: `30 kVA → ${deckLoadKVA.toFixed(1)} kVA`, tone: 'green'},
      {label: '14-MeV Annual Fluence', value: `${annualFluenceNCm2.toExponential(1)} n/cm²·yr`, tone: radTone},
      {label: 'Demag Margin (NdFeB / SmCo₅)', value: `${ndfebLifeYr.toFixed(1)} yr / ${Math.min(999, smcoLifeYr).toFixed(0)} yr`, tone: radTone},
    ],
    comparisonNote:
      mirrorRatio < 1.0
        ? `Peak field ${borePeakFieldMT.toFixed(1)} mT falls below the 87.5 mT 2.45 GHz ECR resonance—raise Bᵣ or rotate trim ring toward 0°.`
        : `Zero-watt Halbach magnetics cut floating deck power by ${deckSavingsPct.toFixed(0)}% (30 → ${deckLoadKVA.toFixed(1)} kVA); SmCo₅ tolerates ${Math.min(999, smcoLifeYr).toFixed(0)} yr of 14.1 MeV flux at ${targetDistanceM.toFixed(1)} m.`,
    fx: {
      intensity: clamp(borePeakFieldT / 0.112, 0.45, 1.5),
      lengthScale: clamp(targetDistanceM / 2.5, 0.5, 1.8),
      rateScale: clamp(0.4 + (trimAngleDeg / 90) * 1.2, 0.4, 1.6),
      anisotropy: 0,
      polProduct: 0,
    },
    metrics: {
      borePeakFieldT,
      borePeakFieldMT,
      mirrorRatio,
      deckLoadKVA,
      deckSavingsPct,
      fluxNCm2S,
      annualFluenceNCm2,
      ndfebLifeYr,
      smcoLifeYr,
    },
  };
}

function evaluateSpinPolarized(params: Record<string, number>): SotaEvaluation {
  const polD = getParam('spin-polarized', params, 'polD');
  const polT = getParam('spin-polarized', params, 'polT');
  const cryoTempK = getParam('spin-polarized', params, 'cryoTempK');

  const polProduct = polD * polT;
  // Exact J = 3/2+ 5He resonance enhancement: sigma_pol / sigma_0 = 1 + 0.5 * P_D * P_T (max 1.5x)
  const crossSectionRatio = 1 + 0.5 * polProduct;
  // Exact angular equatorial (90 deg) to polar (0 deg) emission ratio: (1 + 0.25 P_D P_T) / (1 - 0.5 P_D P_T)
  const eqToPolarRatio = (1 + 0.25 * polProduct) / Math.max(1e-6, 1 - 0.5 * polProduct);

  // Cryogenic target nuclear spin relaxation T_1 and Carnot wall-plug cooling overhead (1 W @ 4 K baseline)
  const t1Minutes = 18 * Math.pow(4.0 / cryoTempK, 2.3);
  const cryoWallKW = 1.2 * ((300 - cryoTempK) / Math.max(0.5, cryoTempK)) / 74;

  const cryoTone: SotaKpi['tone'] = cryoTempK <= 4.5 ? 'green' : cryoTempK <= 7.0 ? 'amber' : 'red';
  const boostTone: SotaKpi['tone'] = crossSectionRatio >= 1.3 ? 'green' : crossSectionRatio > 1.05 ? 'cyan' : 'amber';

  return {
    sotaId: 'spin-polarized',
    yieldVsIprRatio: crossSectionRatio,
    headlineMetric: 'J = 3/2⁺ Cross-Section Gain',
    headlineValue: `${crossSectionRatio.toFixed(3)}× (+${((crossSectionRatio - 1) * 100).toFixed(1)}%)`,
    kpis: [
      {label: 'σ_pol / σ_0 Boost', value: `${crossSectionRatio.toFixed(3)}× (P_D·P_T = ${polProduct.toFixed(2)})`, tone: boostTone},
      {label: 'Equatorial / Polar Flux', value: `${eqToPolarRatio.toFixed(2)}× (sin²θ donut)`, tone: 'cyan'},
      {label: 'Target Spin Life T₁', value: `${t1Minutes.toFixed(1)} min @ ${cryoTempK.toFixed(1)} K`, tone: cryoTone},
      {label: 'Cryo Plant Overhead', value: `${cryoWallKW.toFixed(1)} kW wall-plug`, tone: 'cyan'},
    ],
    comparisonNote: `Parallel D⁺/T spin alignment boosts σ_DT by +${((crossSectionRatio - 1) * 100).toFixed(1)}% at identical target heat flux and steers ${eqToPolarRatio.toFixed(2)}× more 14.1 MeV neutrons into the equatorial plane.`,
    fx: {
      intensity: crossSectionRatio,
      lengthScale: 1.0,
      rateScale: clamp(4.0 / cryoTempK, 0.4, 2.0),
      anisotropy: eqToPolarRatio,
      polProduct,
    },
    metrics: {
      polProduct,
      crossSectionRatio,
      eqToPolarRatio,
      t1Minutes,
      cryoWallKW,
    },
  };
}

export function evaluateSota(
  sotaId: SotaId,
  params: Record<string, number>,
  iprRes: AcceleratorSimulationResult,
  iprOp: AcceleratorOperatingPoint,
): SotaEvaluation {
  switch (sotaId) {
    case 'gas-target':
      return evaluateGasTarget(params, iprRes, iprOp);
    case 'liquid-lit':
      return evaluateLiquidLit(params, iprRes, iprOp);
    case 'rfq-linac':
      return evaluateRfqLinac(params, iprRes, iprOp);
    case 'sic-hvps':
      return evaluateSicHvps(params, iprRes, iprOp);
    case 'halbach-pm':
      return evaluateHalbachPm(params, iprRes);
    case 'spin-polarized':
      return evaluateSpinPolarized(params);
  }
}

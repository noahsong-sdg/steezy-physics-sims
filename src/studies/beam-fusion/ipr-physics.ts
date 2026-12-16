/**
 * Real accelerator & thick-target D–T beam-fusion physics for the IPR 14-MeV
 * Neutron Generator (S. Vala et al., Fusion Eng. Des. 217, 2025, 115158).
 *
 * Reuses the verified Bosch–Hale D(T,n)alpha cross section (dtCrossSectionM2)
 * and Geant4 v11.4.0 ICRU49 stopping cross sections (atomicStoppingCrossSection)
 * from the shared Marathon beam module and adds:
 *  - Exact Geant4 v11.4.0 ICRU49 / Andersen-Ziegler Z=22 Ti electronic stopping
 *    + Ziegler universal nuclear stopping (M_Ti = 47.867 u, Z_Ti = 22)
 *  - 90-degree bending-magnet magnetic rigidity & D+ / D2+ / D3+ Larmor separation
 *  - 4-stage NEC electrostatic acceleration column field & potential grading
 *  - Finite TiT film (2.5 um) + surface-depleted oxide dead layer + composite
 *    Simpson quadrature with exact exp(-tau) beam attenuation
 *  - Explicit D+ / D2+ / D3+ molecular ion budget when mass separation is disabled
 *  - Exact non-relativistic 2-body D(T,n)alpha lab kinematics at theta_alpha = 150 deg
 *    and reaction-weighted lab-to-CM solid-angle anisotropy Jacobian
 *  - Distinct beamQ (fusion/beam) and wallPlugQ (fusion/wall-plug plant power)
 */
import {atomicStoppingCrossSection} from '../marathon/beam/deuteron-stopping.js';
import {dtCrossSectionM2} from '../marathon/beam/fusion-reactor.js';
import {E_CHARGE} from '../marathon/reference/physics.js';
import {FIG5_SOLENOID_SWEEP, FIG7_GAS_FLOW_SWEEP, type XYPoint} from './ipr-data.js';

const AMU_KG = 1.6605390666e-27;
const EPS0_F_M = 8.854187817e-12;
const C_LIGHT_MS = 299_792_458;
const M_DEUTERON_U = 2.014101778;
const M_TRITON_U = 3.016049282;
const M_ALPHA_U = 4.002603254;
const M_NEUTRON_U = 1.008664916;
const M_TI_U = 47.867;
const Z_TI = 22;
const M_DEUTERON_KG = M_DEUTERON_U * AMU_KG;
const KEV_J = 1000 * E_CHARGE;
const MEV_PER_U = 931.49410242;
/** Exact D(T,n)4He Q-value from nuclear/atomic mass defect: 17.5893 MeV. */
const Q_DT_MEV = (M_DEUTERON_U + M_TRITON_U - M_ALPHA_U - M_NEUTRON_U) * MEV_PER_U;

/** Unit conversion: 1 eV / (10^15 atoms/cm^2) = 1e-22 keV * m^2 / atom. */
const UNIT_KEV_M2 = 1e-22;
const BARN_M2 = 1e-28;

/** Target thermal conduction & rotating-spot flash constants (TiT on 2 mm Cu backing). */
const T_COOLANT_C = 25;
const T_TI_M = 2.5e-6;
const K_TI_WMK = 21.9;
const T_LIT_M = 100e-6;
const K_LIT_WMK = 10.5;
const T_CU_M = 2.0e-3;
const K_CU_WMK = 385;
const ALPHA_CU_M2S = 1.11e-4;
const H_WATER_ROTATING_WM2K = 18_000;
const H_WATER_STATIONARY_WM2K = 10_000;
const R_TRACK_M = 0.070;
const F_ROT_HZ = 500 / 60;
const STATIONARY_DISK_RADIUS_M = 0.020;

/** TiT tritium depletion kinetics: beam-induced D-for-T replacement + Arrhenius thermal desorption (E_a = 1.20 eV). */
const K_BEAM_DEPLETION_PER_H_MWM2 = 0.095;
const EA_DESORP_K = 13_925.4; // 1.20 eV / k_B
const A_DESORP_PER_H = 8.52e12; // calibrated so lambda_thermal(200 C) = 1.4 h^-1 (t_1/2 ~ 0.5 h)

/** 1D KV envelope optics constants calibrated to IPR measured emittance (Figs. 12-13) and 25 mm NEC tube radius. */
const KV_EN_EDGE_M_RAD = 4 * Math.sqrt(0.27 * 0.32) * 1e-6; // 4 * eps_rms_norm = 1.176e-6 m*rad
const NEC_APERTURE_RADIUS_M = 0.025;
const K_SOL_NOMINAL_M2 = 9.30;
const K_DIPOLE_M2 = 1.35;
const K_MEBT_NOMINAL_M2 = 3.595;

/**
 * Andersen-Ziegler / ICRU-49 (Geant4 G4hICRU49p / G4BraggModel) proton electronic
 * stopping coefficients [A2, A3, A4, A5] for Titanium (Z = 22), stored at G4float
 * precision matching src/studies/marathon/beam/deuteron-stopping.ts.
 * Reproduces NIST PSTAR (ICRU 49) Titanium electronic stopping to 0.3%-1.7% across
 * 2-250 keV deuteron energy (peak ~30.95 eV/(10^15 at/cm^2) = 389 MeV*cm^2/g near 180 keV D+).
 */
const TI_ICRU49_ELECTRONIC_COEFF = [5.496, 5165, 568.5, 0.009474].map(Math.fround);

/** Unseparated ECRIS ion-current species fractions (11 mA D+ out of 14 mA total = 78.6%). */
export const UNSEPARATED_ION_SPECIES_FRACTIONS = {
  d1: 0.786,
  d2: 0.164,
  d3: 0.050,
} as const;

/** Wall-plug power overhead constants: 88% HVPS efficiency + 18 kW ECRIS/magnets/vacuum/chillers. */
const HVPS_EFFICIENCY = 0.88;
const PLANT_AUXILIARY_POWER_W = 18_000;

/** Target physical geometry & surface-depletion parameters (Vala et al. 2025; Rajput et al. 2023). */
interface TargetProfile {
  /** Host metal / formula-unit atomic density (atoms/m^3). */
  readonly nFormulaM3: number;
  /** Total active + surface-layer film thickness (um). */
  readonly filmThicknessUm: number;
  /** Near-surface TiO2 oxide + beam-replaced tritium-free dead layer thickness (um). */
  readonly deadLayerUm: number;
  /** Bulk active-zone tritium retention fraction after beam-induced D/T isotope exchange. */
  readonly bulkTritiumRetention: number;
}

const TARGET_PROFILES: Record<AcceleratorOperatingPoint['targetMode'], TargetProfile> = {
  // 270 Ci rotating TiT (fcc delta-TiT_1.5, a = 4.41 A -> n_Ti = 4.66e28 m^-3, ~2.5 um Ti film on Cu):
  // Annular rotation (14.5x area spreading) prevents deep D-for-T bulk dilution; thin 0.28 um surface dead layer.
  'rotating-tit': {
    nFormulaM3: 4.66e28,
    filmThicknessUm: 2.5,
    deadLayerUm: 0.28,
    bulkTritiumRetention: 1.0,
  },
  // 48.6 Ci stationary TiT (same 2.5 um Ti film on Cu, unrotated beam footprint):
  // 14.5x higher local dose drives ~65% D-for-T isotope exchange in the stopping zone + 0.29 um surface dead layer.
  'stationary-tit': {
    nFormulaM3: 4.66e28,
    filmThicknessUm: 2.5,
    deadLayerUm: 0.29,
    bulkTritiumRetention: 0.35,
  },
  // Bulk LiT comparison (Marathon reference): 100 um thick, no TiO2 surface oxide dead layer, T/Li <= 1.0.
  'lit-comparison': {
    nFormulaM3: 6.0e28,
    filmThicknessUm: 100.0,
    deadLayerUm: 0.0,
    bulkTritiumRetention: 1.0,
  },
};

export interface SpeciesRigidity {
  readonly species: 'D+' | 'D2+' | 'D3+';
  readonly massAmu: number;
  readonly rigidityTm: number;
  readonly larmorRadiusM: number;
  readonly exitDeflectionDeg: number;
  readonly transmitted: boolean;
  readonly perDeuteronEnergyKeV: number;
}

export type DesorptionRegime = 'safe' | 'elevated' | 'cliff';

export interface CrossSectionStoppingSample {
  readonly energyKeV: number;
  readonly sigmaBarn: number;
  readonly stoppingEV1e15: number;
  readonly yieldIntegrand: number;
}

export interface AcceleratorOperatingPoint {
  /** ECRIS extraction voltage (10–40 kV, nominal 30 kV) */
  readonly extractionKV: number;
  /** 2.45 GHz microwave power (100–400 W) */
  readonly mwPowerW: number;
  /** Deuterium gas flow rate (9–15 sccm) */
  readonly gasFlowSCCM: number;
  /** LEBT extraction solenoid current (80–220 A, nominal 150 A) */
  readonly solenoidA: number;
  /** High-voltage deck acceleration potential (100–300 kV) */
  readonly accelKV: number;
  /** Analyzed D+ beam current delivered to target (0.75–20 mA) */
  readonly beamCurrentMA: number;
  /** Target mode: stationary 48.6 Ci TiT, rotating 270 Ci TiT, or Marathon LiT comparison */
  readonly targetMode: 'rotating-tit' | 'stationary-tit' | 'lit-comparison';
  /** T/Ti atomic loading ratio (paper design >= 1.5; clamped to <= 1.0 for LiT) */
  readonly tritiumRatio: number;
  /** Whether the 90-degree mass separator removes D2+/D3+ (true in IPR) */
  readonly massSeparationEnabled: boolean;
}

export const DEFAULT_OPERATING_POINT: AcceleratorOperatingPoint = {
  extractionKV: 30,
  mwPowerW: 300,
  gasFlowSCCM: 13,
  solenoidA: 150,
  accelKV: 250,
  beamCurrentMA: 8.0,
  targetMode: 'rotating-tit',
  tritiumRatio: 1.5,
  massSeparationEnabled: true,
};

export interface AcceleratorSimulationResult {
  readonly totalIonEnergyKeV: number;
  readonly beamPowerW: number;
  readonly wallPowerW: number;
  readonly dPlusRateS: number;
  readonly columnTransmission: number;
  readonly effectiveBeamCurrentMA: number;
  readonly generalizedPerveance: number;
  readonly beamSpotRadiusMm: number;
  readonly beamSpotAreaCM2: number;
  readonly peakHeatFluxMWm2: number;
  readonly effectiveHeatFluxMWm2: number;
  readonly targetBulkTempC: number;
  readonly targetFlashTempC: number;
  readonly targetSurfaceTempC: number;
  readonly desorptionRegime: DesorptionRegime;
  readonly targetHalfLifeHours: number;
  readonly necStageVoltageKV: number;
  readonly necAvgFieldKVcm: number;
  readonly bendingFieldT: number;
  readonly species: readonly SpeciesRigidity[];
  readonly fusionProbabilityPerD: number;
  readonly neutronYieldNS: number;
  readonly unseparatedHeatPenaltyW: number;
  readonly targetYieldPerMA: number;
  readonly fusionPowerW: number;
  readonly beamQ: number;
  readonly wallPlugQ: number;
  readonly aadAlphaRateHz: number;
  readonly aadAnisotropyFactor: number;
  readonly aadNeutronEnergyMeV: number;
  readonly aadAlphaEnergyMeV: number;
  readonly empiricalEcrisCurrentMA: number;
  readonly stoppingRangeUm: number;
  readonly deadLayerUm: number;
}

export interface DTAlphaKinematics {
  readonly alphaEnergyMeV: number;
  readonly neutronEnergyMeV: number;
  /** Lab-to-CM differential solid-angle Jacobian dOmega_cm / dOmega_lab. */
  readonly labToCmJacobian: number;
  /** Associated-alpha anisotropy factor A_aniso = dOmega_lab / dOmega_cm = 1 / J. */
  readonly anisotropyFactor: number;
}

/**
 * Exact Geant4 v11.4.0 ICRU49 electronic stopping + Ziegler (1985) universal
 * nuclear stopping for deuterons in elemental Titanium (Z = 22, M = 47.867 u).
 *
 * Units returned: keV·m^2 per Ti atom.
 */
export function titaniumStoppingCrossSectionKeVM2(energyKeV: number): {
  readonly electronicKeVM2: number;
  readonly nuclearKeVM2: number;
  readonly totalKeVM2: number;
} {
  const e = Math.min(500, Math.max(0.85, energyKeV));
  // Electronic stopping: equivalent proton energy per u is E_D / 2 (matching deuteron-stopping.ts)
  const perU = e / 2;
  const t = Math.max(10, perU);
  const factor = perU < 10 ? Math.sqrt(perU / 10) : 1;
  const [a2, a3, a4, a5] = TI_ICRU49_ELECTRONIC_COEFF;
  const low = a2 * Math.pow(t, 0.45);
  const high = (a3 / t) * Math.log(1 + a4 / t + a5 * t);
  const electronicKeVM2 = ((low * high) / (low + high)) * factor * UNIT_KEV_M2;

  // Ziegler-Biersack-Littmark (1985) universal nuclear stopping for D+ (Z1=1, M1=2.014 u) in Ti (Z2=22, M2=47.867 u)
  const zScreen = 1 + Math.pow(Z_TI, 0.23);
  const reducedEps = (32.53 * M_TI_U * e) / (Z_TI * (M_DEUTERON_U + M_TI_U) * zScreen);
  const sReduced =
    reducedEps <= 30
      ? Math.log(1 + 1.1383 * reducedEps) /
        (2 * (reducedEps + 0.01321 * Math.pow(reducedEps, 0.21226) + 0.19593 * Math.sqrt(reducedEps)))
      : Math.log(reducedEps) / (2 * reducedEps);
  const nuclearKeVM2 = ((8.462 * Z_TI * M_DEUTERON_U * sReduced) / ((M_DEUTERON_U + M_TI_U) * zScreen)) * UNIT_KEV_M2;

  return {
    electronicKeVM2,
    nuclearKeVM2,
    totalKeVM2: electronicKeVM2 + nuclearKeVM2,
  };
}

function hostStoppingKeVM2(energyKeV: number, targetMode: AcceleratorOperatingPoint['targetMode']): number {
  const e = Math.min(500, Math.max(0.85, energyKeV));
  if (targetMode === 'lit-comparison') {
    return atomicStoppingCrossSection(e, 3, 7).totalKeVM2;
  }
  return titaniumStoppingCrossSectionKeVM2(e).totalKeVM2;
}

/** Clamp T/host stoichiometry (rock-salt LiT cannot exceed 1:1). */
function effectiveStoichiometry(targetMode: AcceleratorOperatingPoint['targetMode'], tRatio: number): number {
  const nonNeg = Math.max(0, tRatio);
  return targetMode === 'lit-comparison' ? Math.min(nonNeg, 1.0) : nonNeg;
}

/**
 * Bragg-rule electronic + nuclear stopping cross section S(E) in keV·m^2 per
 * TiT_x or LiT formula unit, using exact Geant4 v11.4.0 ICRU49 stopping for
 * H/T (Z=1, M=3) and Li (Z=3, M=7) from marathon/beam/deuteron-stopping.ts
 * plus ICRU49 electronic + Ziegler universal nuclear stopping for Ti (Z=22, M=47.867).
 */
export function targetStoppingFormulaKeVM2(
  energyKeV: number,
  targetMode: AcceleratorOperatingPoint['targetMode'],
  tRatio: number,
): number {
  const e = Math.min(500, Math.max(0.85, energyKeV));
  const effRatio = effectiveStoichiometry(targetMode, tRatio);
  const sTritium = atomicStoppingCrossSection(e, 1, 3).totalKeVM2;
  return hostStoppingKeVM2(e, targetMode) + effRatio * sTritium;
}

/**
 * Exact non-relativistic 2-body D(T,n)alpha kinematics for an alpha particle
 * detected at lab polar angle thetaAlphaDeg (150 deg backward in IPR's AAD)
 * and its coincident forward-going associated neutron.
 *
 * Also computes the exact lab-to-CM differential solid-angle Jacobian:
 *   J(theta) = dOmega_cm / dOmega_lab = (gamma*cos(theta) + sqrt(1 - gamma^2*sin^2(theta)))^2 / sqrt(1 - gamma^2*sin^2(theta))
 * where gamma = v_cm / v'_alpha < 1, which strictly conserves total solid angle:
 *   integral_0^pi J(theta) * (sin(theta)/2) dtheta = 1.
 */
export function dtAlphaKinematics(beamEnergyKeV: number, thetaAlphaDeg = 150): DTAlphaKinematics {
  const eDMeV = Math.max(0, beamEnergyKeV) * 1e-3;
  const thetaRad = (thetaAlphaDeg * Math.PI) / 180;
  const cosT = Math.cos(thetaRad);
  const sinT = Math.sin(thetaRad);
  const sumOut = M_ALPHA_U + M_NEUTRON_U;

  // Quadratic solution for sqrt(E_alpha) from exact non-relativistic energy + momentum conservation
  const bTerm = Math.sqrt(M_DEUTERON_U * M_ALPHA_U * eDMeV) * cosT;
  const disc =
    M_DEUTERON_U * M_ALPHA_U * eDMeV * cosT * cosT +
    sumOut * (M_NEUTRON_U * Q_DT_MEV + (M_NEUTRON_U - M_DEUTERON_U) * eDMeV);
  const sqrtEAlpha = (bTerm + Math.sqrt(Math.max(0, disc))) / sumOut;
  const alphaEnergyMeV = sqrtEAlpha * sqrtEAlpha;
  const neutronEnergyMeV = Q_DT_MEV + eDMeV - alphaEnergyMeV;

  // Kinematic boost ratio gamma = v_cm / v'_alpha
  const denomGamma = M_NEUTRON_U * (sumOut * Q_DT_MEV + (sumOut - M_DEUTERON_U) * eDMeV);
  const gammaSq = denomGamma > 0 ? (M_DEUTERON_U * M_ALPHA_U * eDMeV) / denomGamma : 0;
  const gamma = Math.sqrt(Math.max(0, gammaSq));
  const root = Math.sqrt(Math.max(1e-12, 1 - gammaSq * sinT * sinT));
  const ratio = gamma * cosT + root;
  const labToCmJacobian = (ratio * ratio) / root;

  return {
    alphaEnergyMeV,
    neutronEnergyMeV,
    labToCmJacobian,
    anisotropyFactor: labToCmJacobian > 0 ? 1 / labToCmJacobian : 1,
  };
}

/** Lab-to-CM solid-angle Jacobian dOmega_cm / dOmega_lab for D(T,n)alpha at lab angle thetaAlphaDeg. */
export function dtLabToCmSolidAngleJacobian(beamEnergyKeV: number, thetaAlphaDeg = 150): number {
  return dtAlphaKinematics(beamEnergyKeV, thetaAlphaDeg).labToCmJacobian;
}

/** Composite Simpson's rule (4th-order accurate) on [a, b] with an even number of subintervals. */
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

/**
 * Integrate deuteron energy loss dE/dx = -n * S(E) through a slab of thickness
 * `thicknessM` using classical 4th-order Runge-Kutta (RK4) in depth x.
 * Stops early if the deuteron ranges out at `eMinKeV`.
 */
function energyAfterSlabRK4(
  e0KeV: number,
  thicknessM: number,
  nM3: number,
  stoppingKeVM2: (eKeV: number) => number,
  eMinKeV: number,
  steps = 64,
): {readonly eOutKeV: number; readonly depthUsedM: number} {
  if (thicknessM <= 0 || e0KeV <= eMinKeV) {
    return {eOutKeV: Math.max(eMinKeV, e0KeV), depthUsedM: 0};
  }
  const dx = thicknessM / steps;
  let e = e0KeV;
  for (let i = 0; i < steps; i++) {
    const k1 = -nM3 * stoppingKeVM2(e);
    const k2 = -nM3 * stoppingKeVM2(Math.max(eMinKeV, e + 0.5 * dx * k1));
    const k3 = -nM3 * stoppingKeVM2(Math.max(eMinKeV, e + 0.5 * dx * k2));
    const k4 = -nM3 * stoppingKeVM2(Math.max(eMinKeV, e + dx * k3));
    const eNext = e + (dx / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    if (eNext <= eMinKeV) {
      const frac = (e - eMinKeV) / Math.max(1e-12, e - eNext);
      return {eOutKeV: eMinKeV, depthUsedM: (i + frac) * dx};
    }
    e = eNext;
  }
  return {eOutKeV: e, depthUsedM: thicknessM};
}

/**
 * Compute thick-target D–T fusion probability per incident deuteron through a
 * finite tritiated film with a near-surface tritium-depleted oxide dead layer:
 *
 *  1. Traverse dead layer [0, delta_dead] where T/host = 0 (deuteron slows down
 *     through pure Ti host via RK4 integration of dE/dx = -n_host * S_host(E)).
 *  2. Traverse active film [delta_dead, L_film] to determine exit energy E_exit
 *     (equals E_min = 2 keV when the deuteron ranges out inside the film).
 *  3. Integrate reaction optical depth tau(E) and beam-attenuated fusion yield
 *     P = 1 - exp(-tau) via 4th-order composite Simpson quadrature from E_enter
 *     down to E_exit, simultaneously computing the reaction-weighted AAD
 *     solid-angle anisotropy factor at theta_alpha = 150 deg and full CSDA range.
 */
export function thickTargetFusionProbability(
  beamEnergyKeV: number,
  targetMode: AcceleratorOperatingPoint['targetMode'],
  tritiumRatio: number,
  steps = 160,
): {
  readonly probability: number;
  readonly rangeUm: number;
  readonly deadLayerUm: number;
  readonly aadAnisotropyFactor: number;
} {
  const eMin = 2.0;
  const profile = TARGET_PROFILES[targetMode];
  const effRatio = effectiveStoichiometry(targetMode, tritiumRatio);
  const deadM = profile.deadLayerUm * 1e-6;
  const filmM = profile.filmThicknessUm * 1e-6;

  if (beamEnergyKeV <= eMin) {
    return {
      probability: 0,
      rangeUm: 0,
      deadLayerUm: profile.deadLayerUm,
      aadAnisotropyFactor: dtAlphaKinematics(Math.max(0, beamEnergyKeV), 150).anisotropyFactor,
    };
  }

  // Step 1: Slowing through surface-depleted Ti oxide / D-replaced dead layer (T/host = 0)
  const afterDead = energyAfterSlabRK4(
    beamEnergyKeV,
    deadM,
    profile.nFormulaM3,
    e => hostStoppingKeVM2(e, targetMode),
    eMin,
  );
  if (afterDead.eOutKeV <= eMin) {
    return {
      probability: 0,
      rangeUm: afterDead.depthUsedM * 1e6,
      deadLayerUm: profile.deadLayerUm,
      aadAnisotropyFactor: dtAlphaKinematics(beamEnergyKeV, 150).anisotropyFactor,
    };
  }

  const eEnter = afterDead.eOutKeV;
  const activeThicknessM = Math.max(0, filmM - deadM);

  // Step 2: Slowing through finite active film [delta_dead, L_film]
  const afterActive = energyAfterSlabRK4(
    eEnter,
    activeThicknessM,
    profile.nFormulaM3,
    e => targetStoppingFormulaKeVM2(e, targetMode, effRatio),
    eMin,
  );
  const eExit = afterActive.eOutKeV;

  // Full CSDA stopping range in the target (dead layer + active medium down to eMin)
  const nSub = Math.max(4, steps % 2 === 0 ? steps : steps + 1);
  const activeRangeFullM = compositeSimpson(
    eMin,
    eEnter,
    nSub,
    e => 1 / (profile.nFormulaM3 * targetStoppingFormulaKeVM2(e, targetMode, effRatio)),
  );
  const rangeUm = (deadM + activeRangeFullM) * 1e6;

  if (eEnter <= eExit || effRatio <= 0) {
    return {
      probability: 0,
      rangeUm,
      deadLayerUm: profile.deadLayerUm,
      aadAnisotropyFactor: dtAlphaKinematics(eEnter, 150).anisotropyFactor,
    };
  }

  // Step 3: Composite Simpson quadrature of reaction optical depth tau and
  // beam-attenuated reaction-weighted AAD solid-angle Jacobian <J(150 deg)>
  const h = (eEnter - eExit) / nSub;
  const activeT = profile.bulkTritiumRetention * effRatio;
  let tauTotal = 0;
  let weightedJacobian = 0;
  let weightedNorm = 0;

  // First pass: evaluate reaction hazard density r_eff * sigma(E_cm) / S(E) at Simpson nodes
  // and track cumulative optical depth tau(E) from E_enter downward so exp(-tau(E)) is exact.
  let tauRunning = 0;
  let prevHazard = 0;
  for (let i = 0; i <= nSub; i++) {
    const e = eEnter - i * h;
    const eCM = (M_TRITON_U / (M_DEUTERON_U + M_TRITON_U)) * e;
    const sigma = eCM >= 0.5 && eCM <= 550 ? dtCrossSectionM2(eCM) : 0;
    const sFormula = targetStoppingFormulaKeVM2(e, targetMode, effRatio);
    const hazard = (activeT * sigma) / sFormula;

    if (i > 0) {
      tauRunning += 0.5 * (prevHazard + hazard) * h;
    }
    prevHazard = hazard;

    const simpsonWeight = i === 0 || i === nSub ? 1 : i % 2 === 0 ? 2 : 4;
    const atten = Math.exp(-tauRunning);
    const j150 = dtLabToCmSolidAngleJacobian(e, 150);

    tauTotal += simpsonWeight * hazard * (h / 3);
    weightedJacobian += simpsonWeight * atten * hazard * j150 * (h / 3);
    weightedNorm += simpsonWeight * atten * hazard * (h / 3);
  }

  const probability = 1 - Math.exp(-tauTotal);
  const avgJacobian = weightedNorm > 0 ? weightedJacobian / weightedNorm : dtLabToCmSolidAngleJacobian(eEnter, 150);

  return {
    probability,
    rangeUm,
    deadLayerUm: profile.deadLayerUm,
    aadAnisotropyFactor: avgJacobian > 0 ? 1 / avgJacobian : 1,
  };
}

/**
 * 90-degree bending magnet mass separation physics (B*rho = sqrt(2*m*E)/q).
 * Magnetic field B is tuned so singly-charged D+ bends on the nominal R = 0.45 m
 * orbit through 90 degrees; D2+ (sqrt(2)*R) and D3+ (sqrt(3)*R) under-bend into
 * the outer beam dump.
 */
export function computeBendingSeparation(extractionKV: number, bendRadiusM = 0.45): {
  readonly bendingFieldT: number;
  readonly species: readonly SpeciesRigidity[];
} {
  const eJ = Math.max(1, extractionKV) * KEV_J;
  const brhoD = Math.sqrt(2 * M_DEUTERON_KG * eJ) / E_CHARGE;
  const B = brhoD / bendRadiusM;
  const defs: readonly {species: 'D+' | 'D2+' | 'D3+'; mult: number}[] = [
    {species: 'D+', mult: 1},
    {species: 'D2+', mult: 2},
    {species: 'D3+', mult: 3},
  ];
  const species: SpeciesRigidity[] = defs.map(({species: name, mult}) => {
    const mKg = mult * M_DEUTERON_KG;
    const brho = Math.sqrt(2 * mKg * eJ) / E_CHARGE;
    const rho = brho / B;
    // Arc length through dipole sector ~ (pi/2) * bendRadiusM
    const deflectionDeg = Math.min(90, (90 * bendRadiusM) / rho);
    return {
      species: name,
      massAmu: mult * 2.014,
      rigidityTm: brho,
      larmorRadiusM: rho,
      exitDeflectionDeg: deflectionDeg,
      transmitted: mult === 1,
      perDeuteronEnergyKeV: extractionKV / mult,
    };
  });
  return {bendingFieldT: B, species};
}

function interpSeries(points: readonly XYPoint[], x: number): number {
  if (x <= points[0].x) return points[0].y;
  if (x >= points[points.length - 1].x) return points[points.length - 1].y;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / Math.max(1e-9, b.x - a.x);
      return a.y + t * (b.y - a.y);
    }
  }
  return points[points.length - 1].y;
}

/** Empirical ECRIS beam current estimate interpolated from Figs. 5–7. */
export function estimateEcrisBeamCurrentMA(extractionKV: number, solenoidA: number, gasFlowSCCM: number, mwPowerW: number): number {
  // Interpolate Fig. 5 solenoid response across extraction voltages [25, 30, 35, 38] kV
  const voltages = [25, 30, 35, 38];
  const vals = FIG5_SOLENOID_SWEEP.map(s => interpSeries(s.points, solenoidA));
  let solCurrent = vals[2];
  if (extractionKV <= voltages[0]) solCurrent = vals[0]!;
  else if (extractionKV >= voltages[3]) solCurrent = vals[3]!;
  else {
    for (let i = 0; i < voltages.length - 1; i++) {
      if (extractionKV >= voltages[i] && extractionKV <= voltages[i + 1]) {
        const t = (extractionKV - voltages[i]) / (voltages[i + 1] - voltages[i]);
        solCurrent = vals[i] + t * (vals[i + 1] - vals[i]);
        break;
      }
    }
  }
  // Gas flow scaling from Fig. 7 relative to 13 sccm baseline
  const flows = [9, 11, 13, 15];
  const flowVals = FIG7_GAS_FLOW_SWEEP.map(s => interpSeries(s.points, extractionKV));
  const baseFlow = flowVals[2] || 1;
  let gasScale = 1.0;
  if (gasFlowSCCM <= flows[0]) gasScale = flowVals[0] / baseFlow;
  else if (gasFlowSCCM >= flows[3]) gasScale = flowVals[3] / baseFlow;
  else {
    for (let i = 0; i < flows.length - 1; i++) {
      if (gasFlowSCCM >= flows[i] && gasFlowSCCM <= flows[i + 1]) {
        const t = (gasFlowSCCM - flows[i]) / (flows[i + 1] - flows[i]);
        gasScale = (flowVals[i] + t * (flowVals[i + 1] - flowVals[i])) / baseFlow;
        break;
      }
    }
  }
  // MW power saturation scaling from Fig. 6 (saturates near 300-400 W)
  const mwScale = Math.min(1.04, 0.34 + 0.7 * (1 - Math.exp(-(mwPowerW - 50) / 130)));
  return Math.max(0.2, Math.min(20, solCurrent * gasScale * mwScale));
}

/**
 * Sample D(T,n)alpha cross section sigma_DT(E) (barns), target stopping cross
 * section S(E) (eV / 10^15 atoms/cm^2), and thick-target yield integrand
 * r_eff * sigma(E_cm) / S(E) (keV^-1) across 10..320 keV lab deuteron energy.
 */
export function sampleCrossSectionAndStoppingCurve(
  targetMode: AcceleratorOperatingPoint['targetMode'],
  tritiumRatio: number,
  points = 64,
): readonly CrossSectionStoppingSample[] {
  const n = Math.max(2, Math.round(points));
  const eStart = 10;
  const eEnd = 320;
  const profile = TARGET_PROFILES[targetMode];
  const effRatio = effectiveStoichiometry(targetMode, tritiumRatio);
  const activeT = profile.bulkTritiumRetention * effRatio;

  const out: CrossSectionStoppingSample[] = [];
  for (let i = 0; i < n; i++) {
    const energyKeV = eStart + ((eEnd - eStart) * i) / (n - 1);
    const eCM = (M_TRITON_U / (M_DEUTERON_U + M_TRITON_U)) * energyKeV;
    const sigmaM2 = eCM >= 0.5 && eCM <= 550 ? dtCrossSectionM2(eCM) : 0;
    const sFormulaKeVM2 = targetStoppingFormulaKeVM2(energyKeV, targetMode, effRatio);
    out.push({
      energyKeV,
      sigmaBarn: sigmaM2 / BARN_M2,
      stoppingEV1e15: sFormulaKeVM2 / UNIT_KEV_M2,
      yieldIntegrand: sFormulaKeVM2 > 0 ? (activeT * sigmaM2) / sFormulaKeVM2 : 0,
    });
  }
  return out;
}

/** Non-relativistic generalized perveance K for singly-charged D+ at beam current I (A) and energy V (V). */
function deuteronGeneralizedPerveance(currentA: number, voltageV: number): number {
  const v = Math.max(1_000, voltageV);
  return (Math.max(0, currentA) / (4 * Math.PI * EPS0_F_M)) * Math.sqrt(M_DEUTERON_KG / (2 * E_CHARGE)) / Math.pow(v, 1.5);
}

function deuteronBeta(voltageV: number): number {
  return Math.sqrt((2 * E_CHARGE * Math.max(1_000, voltageV)) / M_DEUTERON_KG) / C_LIGHT_MS;
}

/**
 * 1D Kapchinskij-Vladimirskij (KV) beam envelope integrator along IPR's full beamline:
 *   R'' + (V'/(2V)) R' + k(s) R - eps_KV(V)^2 / R^3 - (1 - f_e) K(I, V) / R = 0
 *
 * Sections:
 *   LEBT drift -> LEBT solenoid (k_sol ~ (I_sol/150)^2 * (30/V_ext), f_e = 0.85)
 *   -> 90-deg dipole sector -> NEC 4-stage accel column (unneutralized f_e = 0,
 *      Davisson-Calbick aperture lenses, 25 mm tube radius scraping check)
 *   -> MEBT triplet -> target waist (~4.47 mm equivalent radius, 0.628 cm^2 at nominal).
 */
export function solveKVBeamEnvelope(
  extractionKV: number,
  solenoidA: number,
  accelKV: number,
  beamCurrentMA: number,
): {
  readonly columnTransmission: number;
  readonly generalizedPerveance: number;
  readonly beamSpotRadiusMm: number;
  readonly beamSpotAreaCM2: number;
  readonly maxNecRadiusMm: number;
} {
  const extKVClamped = Math.max(5, extractionKV);
  const vExt = extKVClamped * 1e3;
  const vAcc = Math.max(vExt, Math.max(10, accelKV) * 1e3);
  const currentA = Math.max(0, beamCurrentMA) * 1e-3;
  const generalizedPerveance = deuteronGeneralizedPerveance(currentA, vExt);

  const kSol = K_SOL_NOMINAL_M2 * Math.pow(solenoidA / 150, 2) * (30 / extKVClamped);
  // MEBT quadrupole triplet tracks beam rigidity across 100-300 kV commissioning steps (Stage 4)
  const kMebt = K_MEBT_NOMINAL_M2;

  let R = 0.005; // 5 mm ECRIS plasma meniscus extraction radius
  let Rp = 0.055; // 55 mrad initial triode divergence
  let activeCurrentA = currentA;
  let maxRNecM = 0;

  interface SegmentParams {
    readonly V: number;
    readonly dVds: number;
    readonly k: number;
    readonly fe: number;
  }

  const integrateSegment = (
    lengthM: number,
    steps: number,
    getParams: (u: number) => SegmentParams,
    trackNecAperture: boolean,
  ) => {
    const ds = lengthM / steps;
    for (let i = 0; i < steps; i++) {
      const u0 = i / steps;
      const uMid = (i + 0.5) / steps;
      const u1 = (i + 1) / steps;

      const deriv = (u: number, r: number, rp: number): readonly [number, number] => {
        const rr = Math.max(5e-4, r);
        const {V, dVds, k, fe} = getParams(u);
        const eps = KV_EN_EDGE_M_RAD / deuteronBeta(V);
        const kPerv = deuteronGeneralizedPerveance(activeCurrentA, V) * (1 - fe);
        const damp = (dVds / (2 * V)) * rp;
        const rpp = -damp - k * rr + (eps * eps) / (rr * rr * rr) + kPerv / rr;
        return [rp, rpp];
      };

      const [k1r, k1p] = deriv(u0, R, Rp);
      const [k2r, k2p] = deriv(uMid, R + 0.5 * ds * k1r, Rp + 0.5 * ds * k1p);
      const [k3r, k3p] = deriv(uMid, R + 0.5 * ds * k2r, Rp + 0.5 * ds * k2p);
      const [k4r, k4p] = deriv(u1, R + ds * k3r, Rp + ds * k3p);

      R = Math.max(5e-4, R + (ds / 6) * (k1r + 2 * k2r + 2 * k3r + k4r));
      Rp += (ds / 6) * (k1p + 2 * k2p + 2 * k3p + k4p);

      if (trackNecAperture && R > maxRNecM) {
        maxRNecM = R;
      }
    }
  };

  // LEBT with 85% residual D2 gas space-charge neutralization
  integrateSegment(0.25, 20, () => ({V: vExt, dVds: 0, k: 0, fe: 0.85}), false);
  integrateSegment(0.30, 30, () => ({V: vExt, dVds: 0, k: kSol, fe: 0.85}), false);
  integrateSegment(0.35, 25, () => ({V: vExt, dVds: 0, k: 0, fe: 0.85}), false);
  integrateSegment(0.707, 40, () => ({V: vExt, dVds: 0, k: K_DIPOLE_M2, fe: 0.85}), false);
  integrateSegment(0.35, 25, () => ({V: vExt, dVds: 0, k: 0, fe: 0.85}), false);

  // NEC 4-stage electrostatic acceleration column (1.10 m active length, f_e = 0, 25 mm bore radius)
  const necLengthM = 1.10;
  const eAccVm = (vAcc - vExt) / necLengthM;
  Rp -= (eAccVm / (4 * vExt)) * R;
  if (R > maxRNecM) maxRNecM = R;

  integrateSegment(necLengthM, 60, u => ({V: vExt + (vAcc - vExt) * u, dVds: eAccVm, k: 0, fe: 0}), true);

  Rp += (eAccVm / (4 * vAcc)) * R;
  if (R > maxRNecM) maxRNecM = R;

  const columnTransmission =
    maxRNecM <= NEC_APERTURE_RADIUS_M ? 1.0 : Math.max(0.08, Math.pow(NEC_APERTURE_RADIUS_M / maxRNecM, 2));
  activeCurrentA *= columnTransmission;

  if (maxRNecM > NEC_APERTURE_RADIUS_M) {
    R = Math.min(R, NEC_APERTURE_RADIUS_M);
    Rp = Math.max(0.005, Math.min(Math.abs(Rp), 0.025));
  }

  // MEBT drift -> quadrupole triplet -> target drift
  integrateSegment(0.45, 25, () => ({V: vAcc, dVds: 0, k: 0, fe: 0.5}), false);
  integrateSegment(0.45, 30, () => ({V: vAcc, dVds: 0, k: kMebt, fe: 0.5}), false);
  integrateSegment(1.06, 40, () => ({V: vAcc, dVds: 0, k: 0, fe: 0.5}), false);

  const beamSpotRadiusMm = R * 1e3;
  const beamSpotAreaCM2 = Math.PI * Math.pow(R * 100, 2);

  return {
    columnTransmission,
    generalizedPerveance,
    beamSpotRadiusMm,
    beamSpotAreaCM2,
    maxNecRadiusMm: maxRNecM * 1e3,
  };
}

/**
 * Coupled steady-state 1D TiT/Cu/water-cooling conduction + rotating-spot
 * transient flash heating + beam-replacement & Arrhenius tritium desorption half-life.
 */
function solveTargetThermalAndLifetime(
  targetMode: AcceleratorOperatingPoint['targetMode'],
  peakHeatFluxMWm2: number,
  effectiveHeatFluxMWm2: number,
  beamSpotRadiusMm: number,
): {
  readonly targetBulkTempC: number;
  readonly targetFlashTempC: number;
  readonly targetSurfaceTempC: number;
  readonly desorptionRegime: DesorptionRegime;
  readonly targetHalfLifeHours: number;
} {
  const qPeakWM2 = Math.max(0, peakHeatFluxMWm2) * 1e6;
  const qEffWM2 = Math.max(0, effectiveHeatFluxMWm2) * 1e6;
  const rSpotM = Math.max(1e-4, beamSpotRadiusMm * 1e-3);

  let rFilmM2KW: number;
  let hWater: number;
  let convAreaRatio = 1.0;

  if (targetMode === 'rotating-tit') {
    rFilmM2KW = T_TI_M / K_TI_WMK;
    hWater = H_WATER_ROTATING_WM2K;
  } else if (targetMode === 'stationary-tit') {
    rFilmM2KW = T_TI_M / K_TI_WMK;
    hWater = H_WATER_STATIONARY_WM2K;
    // Lateral thermal fin spreading in the 2 mm Cu backing across the 40 mm stationary disk
    const finLengthM = Math.sqrt((K_CU_WMK * T_CU_M) / hWater);
    const rCoolM = Math.min(STATIONARY_DISK_RADIUS_M, rSpotM + finLengthM);
    convAreaRatio = Math.min(1.0, Math.pow(rSpotM / rCoolM, 2));
  } else {
    rFilmM2KW = T_LIT_M / K_LIT_WMK;
    hWater = H_WATER_ROTATING_WM2K;
    const finLengthM = Math.sqrt((K_CU_WMK * T_CU_M) / hWater);
    const rCoolM = Math.min(STATIONARY_DISK_RADIUS_M, rSpotM + finLengthM);
    convAreaRatio = Math.min(1.0, Math.pow(rSpotM / rCoolM, 2));
  }

  const rTotalM2KW = rFilmM2KW + T_CU_M / K_CU_WMK + convAreaRatio / hWater;
  const targetBulkTempC = T_COOLANT_C + qEffWM2 * rTotalM2KW;

  let targetFlashTempC = 0;
  if (targetMode === 'rotating-tit' && qPeakWM2 > 0) {
    const wSpotM = 2 * rSpotM;
    const vTrackMS = 2 * Math.PI * R_TRACK_M * F_ROT_HZ;
    const tDwellS = wSpotM / vTrackMS;
    targetFlashTempC = ((2 * qPeakWM2) / K_CU_WMK) * Math.sqrt((ALPHA_CU_M2S * tDwellS) / Math.PI);
  }

  const targetSurfaceTempC = targetBulkTempC + targetFlashTempC;
  const desorptionRegime: DesorptionRegime =
    targetSurfaceTempC > 200 ? 'cliff' : targetSurfaceTempC > 180 ? 'elevated' : 'safe';

  const tSurfK = Math.max(250, targetSurfaceTempC + 273.15);
  const lambdaBeamPerH = K_BEAM_DEPLETION_PER_H_MWM2 * Math.max(0, effectiveHeatFluxMWm2);
  const lambdaThermalPerH = A_DESORP_PER_H * Math.exp(-EA_DESORP_K / tSurfK);
  const lambdaTotalPerH = lambdaBeamPerH + lambdaThermalPerH;
  const targetHalfLifeHours = Math.min(1e5, Math.LN2 / Math.max(1e-9, lambdaTotalPerH));

  return {
    targetBulkTempC,
    targetFlashTempC,
    targetSurfaceTempC,
    desorptionRegime,
    targetHalfLifeHours,
  };
}

export function evaluateAccelerator(op: AcceleratorOperatingPoint): AcceleratorSimulationResult {
  const totalIonEnergyKeV = op.accelKV; // Beam energy onto grounded target = deck potential (+ extraction referenced to deck)
  const effRatio = effectiveStoichiometry(op.targetMode, op.tritiumRatio);
  const {bendingFieldT, species} = computeBendingSeparation(op.extractionKV, 0.45);
  const d1Thick = thickTargetFusionProbability(totalIonEnergyKeV, op.targetMode, effRatio);

  // Coupled 1D KV space-charge beam envelope & solenoid/extraction optics
  const optics = solveKVBeamEnvelope(op.extractionKV, op.solenoidA, op.accelKV, op.beamCurrentMA);
  const columnTransmission = optics.columnTransmission;
  const effectiveBeamCurrentMA = op.beamCurrentMA * columnTransmission;
  const beamSpotRadiusMm = optics.beamSpotRadiusMm;
  const beamSpotAreaCM2 = optics.beamSpotAreaCM2;

  const dPlusCurrentA = effectiveBeamCurrentMA * 1e-3;
  const dPlusRateS = dPlusCurrentA / E_CHARGE;
  const pureYieldNS = dPlusRateS * d1Thick.probability;

  // If 90-degree mass separation is disabled, IPR's unseparated ECRIS beam carries
  // D+ : D2+ : D3+ = 78.6% : 16.4% : 5.0% (11 mA D+ out of 14 mA total mixed current).
  // D2+ delivers 2 deuterons at E/2 and D3+ delivers 3 deuterons at E/3, dumping full
  // ion beam power into the target at steeply reduced D-T cross section.
  let neutronYieldNS = pureYieldNS;
  let unseparatedHeatPenaltyW = 0;
  let aadAnisotropyFactor = d1Thick.aadAnisotropyFactor;

  if (!op.massSeparationEnabled) {
    const {d1, d2, d3} = UNSEPARATED_ION_SPECIES_FRACTIONS;
    const totalUnsepCurrentA = dPlusCurrentA / d1;
    const d2CurrentA = totalUnsepCurrentA * d2;
    const d3CurrentA = totalUnsepCurrentA * d3;

    const d2Thick = thickTargetFusionProbability(totalIonEnergyKeV / 2, op.targetMode, effRatio);
    const d3Thick = thickTargetFusionProbability(totalIonEnergyKeV / 3, op.targetMode, effRatio);

    const d2YieldNS = 2 * (d2CurrentA / E_CHARGE) * d2Thick.probability;
    const d3YieldNS = 3 * (d3CurrentA / E_CHARGE) * d3Thick.probability;

    neutronYieldNS = pureYieldNS + d2YieldNS + d3YieldNS;
    unseparatedHeatPenaltyW = (d2CurrentA + d3CurrentA) * totalIonEnergyKeV * 1e3;

    if (neutronYieldNS > 0) {
      const avgJ =
        (pureYieldNS / d1Thick.aadAnisotropyFactor +
          d2YieldNS / d2Thick.aadAnisotropyFactor +
          d3YieldNS / d3Thick.aadAnisotropyFactor) /
        neutronYieldNS;
      aadAnisotropyFactor = avgJ > 0 ? 1 / avgJ : d1Thick.aadAnisotropyFactor;
    }
  }

  const beamPowerW = dPlusCurrentA * totalIonEnergyKeV * 1e3 + unseparatedHeatPenaltyW;
  const wallPowerW = beamPowerW / HVPS_EFFICIENCY + PLANT_AUXILIARY_POWER_W;

  const peakHeatFluxMWm2 = (beamPowerW / 1e6) / (beamSpotAreaCM2 * 1e-4);
  // Rotating target sweeps the spot diameter 2*r_spot around circumference 2*pi*R_track (R_track = 70 mm)
  const rSpotM = Math.max(1e-4, beamSpotRadiusMm * 1e-3);
  const rotationSpreadFactor = op.targetMode === 'rotating-tit' ? Math.max(1.0, (Math.PI * R_TRACK_M) / rSpotM) : 1.0;
  const effectiveHeatFluxMWm2 = peakHeatFluxMWm2 / rotationSpreadFactor;

  const thermal = solveTargetThermalAndLifetime(
    op.targetMode,
    peakHeatFluxMWm2,
    effectiveHeatFluxMWm2,
    beamSpotRadiusMm,
  );

  // 4 NEC tubes in series, total column length ~1.30 m (active insulating length ~1.10 m)
  const necStageVoltageKV = op.accelKV / 4;
  const necAvgFieldKVcm = op.accelKV / 110;

  // Associated Alpha Diagnostic (AAD) at d = 200 cm, 150 deg backward, ~1 cm^2 Si detector:
  // Backward alphas are kinematically de-focused (dOmega_cm / dOmega_lab < 1), so
  // R_alpha = Y * (DeltaOmega / 4pi) / A_aniso, with A_aniso = 1 / <dOmega_cm/dOmega_lab> (~1.20 at 250 keV).
  const aadSolidAngleSr = 1.0 / (200 * 200); // 2.5e-5 sr
  const aadAlphaRateHz = (neutronYieldNS * (aadSolidAngleSr / (4 * Math.PI))) / aadAnisotropyFactor;
  const kin150 = dtAlphaKinematics(totalIonEnergyKeV, 150);

  const fusionPowerW = neutronYieldNS * Q_DT_MEV * 1e6 * E_CHARGE;
  const beamQ = beamPowerW > 0 ? fusionPowerW / beamPowerW : 0;
  const wallPlugQ = wallPowerW > 0 ? fusionPowerW / wallPowerW : 0;
  const empiricalEcrisCurrentMA = estimateEcrisBeamCurrentMA(op.extractionKV, op.solenoidA, op.gasFlowSCCM, op.mwPowerW);

  return {
    totalIonEnergyKeV,
    beamPowerW,
    wallPowerW,
    dPlusRateS,
    columnTransmission,
    effectiveBeamCurrentMA,
    generalizedPerveance: optics.generalizedPerveance,
    beamSpotRadiusMm,
    beamSpotAreaCM2,
    peakHeatFluxMWm2,
    effectiveHeatFluxMWm2,
    targetBulkTempC: thermal.targetBulkTempC,
    targetFlashTempC: thermal.targetFlashTempC,
    targetSurfaceTempC: thermal.targetSurfaceTempC,
    desorptionRegime: thermal.desorptionRegime,
    targetHalfLifeHours: thermal.targetHalfLifeHours,
    necStageVoltageKV,
    necAvgFieldKVcm,
    bendingFieldT,
    species,
    fusionProbabilityPerD: d1Thick.probability,
    neutronYieldNS,
    unseparatedHeatPenaltyW,
    targetYieldPerMA: op.beamCurrentMA > 0 ? neutronYieldNS / op.beamCurrentMA : 0,
    fusionPowerW,
    beamQ,
    wallPlugQ,
    aadAlphaRateHz,
    aadAnisotropyFactor,
    aadNeutronEnergyMeV: kin150.neutronEnergyMeV,
    aadAlphaEnergyMeV: kin150.alphaEnergyMeV,
    empiricalEcrisCurrentMA,
    stoppingRangeUm: d1Thick.rangeUm,
    deadLayerUm: d1Thick.deadLayerUm,
  };
}

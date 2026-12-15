/**
 * Real accelerator & thick-target D–T beam-fusion physics for the IPR 14-MeV
 * Neutron Generator (S. Vala et al., Fusion Eng. Des. 217, 2025, 115158).
 *
 * Reuses the verified Bosch–Hale D(T,n)alpha cross section (dtCrossSectionM2)
 * from the shared Marathon beam module and adds:
 *  - 90-degree bending-magnet magnetic rigidity & D+ / D2+ / D3+ Larmor separation
 *  - 4-stage NEC electrostatic acceleration column field & potential grading
 *  - Thick-target TiT (T/Ti >= 1.5) & LiT stopping + fusion yield integration
 *  - Rotating vs. stationary target thermal loading & molecular-ion penalty
 *  - Associated Alpha Diagnostic (200 cm, 150 deg) solid-angle & kinematics
 */
import {dtCrossSectionM2} from '../marathon/beam/fusion-reactor.js';
import {E_CHARGE} from '../marathon/reference/physics.js';
import {FIG5_SOLENOID_SWEEP, FIG7_GAS_FLOW_SWEEP, type XYPoint} from './ipr-data.js';

const AMU_KG = 1.6605390666e-27;
const M_DEUTERON_KG = 2.014101778 * AMU_KG;
const KEV_J = 1000 * E_CHARGE;
const Q_DT_MEV = 17.589;

export interface SpeciesRigidity {
  readonly species: 'D+' | 'D2+' | 'D3+';
  readonly massAmu: number;
  readonly rigidityTm: number;
  readonly larmorRadiusM: number;
  readonly exitDeflectionDeg: number;
  readonly transmitted: boolean;
  readonly perDeuteronEnergyKeV: number;
}

export interface AcceleratorOperatingPoint {
  /** ECRIS extraction voltage (15–38 kV) */
  readonly extractionKV: number;
  /** 2.45 GHz microwave power (100–400 W) */
  readonly mwPowerW: number;
  /** Deuterium gas flow rate (9–15 sccm) */
  readonly gasFlowSCCM: number;
  /** LEBT extraction solenoid current (180–240 A) */
  readonly solenoidA: number;
  /** High-voltage deck acceleration potential (100–300 kV) */
  readonly accelKV: number;
  /** Analyzed D+ beam current delivered to target (0.75–20 mA) */
  readonly beamCurrentMA: number;
  /** Target mode: stationary 48.6 Ci TiT, rotating 270 Ci TiT, or Marathon LiT comparison */
  readonly targetMode: 'rotating-tit' | 'stationary-tit' | 'lit-comparison';
  /** T/Ti atomic loading ratio (paper design >= 1.5) */
  readonly tritiumRatio: number;
  /** Whether the 90-degree mass separator removes D2+/D3+ (true in IPR) */
  readonly massSeparationEnabled: boolean;
}

export const DEFAULT_OPERATING_POINT: AcceleratorOperatingPoint = {
  extractionKV: 35,
  mwPowerW: 300,
  gasFlowSCCM: 13,
  solenoidA: 230,
  accelKV: 250,
  beamCurrentMA: 8.0,
  targetMode: 'rotating-tit',
  tritiumRatio: 1.5,
  massSeparationEnabled: true,
};

export interface AcceleratorSimulationResult {
  readonly totalIonEnergyKeV: number;
  readonly beamPowerW: number;
  readonly dPlusRateS: number;
  readonly beamSpotAreaCM2: number;
  readonly peakHeatFluxMWm2: number;
  readonly effectiveHeatFluxMWm2: number;
  readonly necStageVoltageKV: number;
  readonly necAvgFieldKVcm: number;
  readonly bendingFieldT: number;
  readonly species: readonly SpeciesRigidity[];
  readonly fusionProbabilityPerD: number;
  readonly neutronYieldNS: number;
  readonly unseparatedHeatPenaltyW: number;
  readonly targetYieldPerMA: number;
  readonly fusionPowerW: number;
  readonly wallPlugQ: number;
  readonly aadAlphaRateHz: number;
  readonly aadNeutronEnergyMeV: number;
  readonly aadAlphaEnergyMeV: number;
  readonly empiricalEcrisCurrentMA: number;
  readonly stoppingRangeUm: number;
}

/**
 * Electronic + nuclear stopping cross section S(E) in keV·cm^2 / (1e15 atoms)
 * for deuterons in Titanium-Tritide (TiT_x, Bragg rule) or LiT, parameterized
 * to match SRIM/Ziegler-Biersack tables across 10–350 keV.
 *
 * Units returned: keV·m^2 per TiT_x formula unit (or LiT formula unit).
 */
export function targetStoppingFormulaKeVM2(energyKeV: number, targetMode: 'rotating-tit' | 'stationary-tit' | 'lit-comparison', tRatio: number): number {
  const e = Math.max(1.0, energyKeV);
  // SRIM deuteron Bragg-rule stopping in eV / (1e15 atoms/cm^2):
  // H/T Bragg peak ~4.3 eV/(1e15 at/cm^2) at ~120 keV D+; Li ~7.5 at ~140 keV; Ti ~15.5 at ~180 keV.
  const sTritiumEV1e15 = (4.35 * Math.pow(e / 120, 0.5)) / (0.52 + 0.48 * Math.pow(e / 120, 1.25)) + 0.14 / Math.pow(e, 0.35);
  if (targetMode === 'lit-comparison') {
    const sLiEV1e15 = (7.6 * Math.pow(e / 140, 0.5)) / (0.50 + 0.50 * Math.pow(e / 140, 1.22)) + 0.25 / Math.pow(e, 0.35);
    return (sLiEV1e15 + tRatio * sTritiumEV1e15) * 1e-22; // eV/(1e15 at/cm^2) -> keV*m^2
  }
  const sTiEV1e15 = (15.6 * Math.pow(e / 180, 0.48)) / (0.50 + 0.50 * Math.pow(e / 180, 1.20)) + 0.72 / Math.pow(e, 0.38);
  return (sTiEV1e15 + tRatio * sTritiumEV1e15) * 1e-22;
}

/**
 * Compute thick-target D–T fusion probability per incident deuteron by RK4
 * integration of dP/dE = -n_T * sigma_DT(E_cm) / S_formula(E) from E0 down to 5 keV.
 */
export function thickTargetFusionProbability(
  beamEnergyKeV: number,
  targetMode: 'rotating-tit' | 'stationary-tit' | 'lit-comparison',
  tritiumRatio: number,
  steps = 160,
): {readonly probability: number; readonly rangeUm: number} {
  const eMin = 5.0;
  if (beamEnergyKeV <= eMin) return {probability: 0, rangeUm: 0};
  const dE = (beamEnergyKeV - eMin) / steps;
  // Formula-unit number density: TiT_1.5 has ~5.1e28 Ti/m^3; LiT has ~6.0e28 Li/m^3
  const nFormulaM3 = targetMode === 'lit-comparison' ? 6.0e28 : 5.1e28;
  // Effective near-surface tritium retention (Rajput et al. Nucl. Fusion 63, 2023 [Ref 39]):
  // accounts for surface oxide / D-replacement depletion in stationary (48.6 Ci) vs. rotating (270 Ci) TiT.
  const surfaceRetention = targetMode === 'stationary-tit' ? 0.30 : targetMode === 'rotating-tit' ? 0.61 : 0.90;
  let prob = 0;
  let rangeM = 0;
  for (let i = 0; i < steps; i++) {
    const eMid = eMin + (i + 0.5) * dE;
    const eCM = 0.6 * eMid; // m_T / (m_D + m_T) = 3/5
    const sigma = eCM >= 0.5 && eCM <= 550 ? dtCrossSectionM2(eCM) : 0;
    const sFormula = targetStoppingFormulaKeVM2(eMid, targetMode, tritiumRatio);
    // dP = (tritiumRatio * sigma / sFormula) * dE
    prob += surfaceRetention * (tritiumRatio * sigma / sFormula) * dE;
    // dx = dE / (nFormula * sFormula)
    rangeM += dE / (nFormulaM3 * sFormula);
  }
  return {probability: prob, rangeUm: rangeM * 1e6};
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

export function evaluateAccelerator(op: AcceleratorOperatingPoint): AcceleratorSimulationResult {
  const totalIonEnergyKeV = op.accelKV; // Beam energy onto grounded target = deck potential (+ extraction referenced to deck)
  const {bendingFieldT, species} = computeBendingSeparation(op.extractionKV, 0.45);
  const {probability, rangeUm} = thickTargetFusionProbability(totalIonEnergyKeV, op.targetMode, op.tritiumRatio);

  const dPlusCurrentA = op.beamCurrentMA * 1e-3;
  const dPlusRateS = dPlusCurrentA / E_CHARGE;
  const pureYieldNS = dPlusRateS * probability;

  // If 90-degree separation is disabled, IPR reports 14 mA mixed -> 11 mA D+ (21.4% D2+/D3+ molecular fraction).
  // Molecular D2+ carries 2 deuterons each at E/2 (much lower D-T cross section), dumping heat with poor neutron yield.
  const molecularFraction = 3 / 14;
  let neutronYieldNS = pureYieldNS;
  let unseparatedHeatPenaltyW = 0;
  if (!op.massSeparationEnabled) {
    const molecularCurrentA = dPlusCurrentA * (molecularFraction / (1 - molecularFraction));
    const halfEProb = thickTargetFusionProbability(totalIonEnergyKeV / 2, op.targetMode, op.tritiumRatio).probability;
    neutronYieldNS = pureYieldNS + 2 * (molecularCurrentA / E_CHARGE) * halfEProb;
    unseparatedHeatPenaltyW = molecularCurrentA * totalIonEnergyKeV * 1e3;
  }

  const beamPowerW = dPlusCurrentA * totalIonEnergyKeV * 1e3 + unseparatedHeatPenaltyW;
  // Measured optimized elliptical spot: 10.8 mm x 7.4 mm -> area = pi * a * b
  const beamSpotAreaCM2 = Math.PI * 0.54 * 0.37;
  const peakHeatFluxMWm2 = (beamPowerW / 1e6) / (beamSpotAreaCM2 * 1e-4);
  // Rotating target sweeps the 10.8 mm beam across a ~140 mm diameter annulus (~15x area spreading!)
  const rotationSpreadFactor = op.targetMode === 'rotating-tit' ? 14.5 : 1.0;
  const effectiveHeatFluxMWm2 = peakHeatFluxMWm2 / rotationSpreadFactor;

  // 4 NEC tubes in series, total column length ~1.30 m (active insulating length ~1.10 m)
  const necStageVoltageKV = op.accelKV / 4;
  const necAvgFieldKVcm = op.accelKV / 110;

  // Associated Alpha Diagnostic (AAD) at d = 200 cm, 150 deg backward, ~1 cm^2 Si detector
  const aadSolidAngleSr = 1.0 / (200 * 200); // ~2.5e-5 sr
  const aadAlphaRateHz = neutronYieldNS * (aadSolidAngleSr / (4 * Math.PI));
  // Non-relativistic D-T reaction kinematics at 150 deg backward:
  const eDMeV = totalIonEnergyKeV * 1e-3;
  const aadNeutronEnergyMeV = 14.06 - 0.35 * Math.sqrt(eDMeV);
  const aadAlphaEnergyMeV = Q_DT_MEV + eDMeV - aadNeutronEnergyMeV;

  const fusionPowerW = neutronYieldNS * Q_DT_MEV * 1e6 * E_CHARGE;
  const wallPlugQ = beamPowerW > 0 ? fusionPowerW / beamPowerW : 0;
  const empiricalEcrisCurrentMA = estimateEcrisBeamCurrentMA(op.extractionKV, op.solenoidA, op.gasFlowSCCM, op.mwPowerW);

  return {
    totalIonEnergyKeV,
    beamPowerW,
    dPlusRateS,
    beamSpotAreaCM2,
    peakHeatFluxMWm2,
    effectiveHeatFluxMWm2,
    necStageVoltageKV,
    necAvgFieldKVcm,
    bendingFieldT,
    species,
    fusionProbabilityPerD: probability,
    neutronYieldNS,
    unseparatedHeatPenaltyW,
    targetYieldPerMA: op.beamCurrentMA > 0 ? neutronYieldNS / op.beamCurrentMA : 0,
    fusionPowerW,
    wallPlugQ,
    aadAlphaRateHz,
    aadNeutronEnergyMeV,
    aadAlphaEnergyMeV,
    empiricalEcrisCurrentMA,
    stoppingRangeUm: rangeUm,
  };
}

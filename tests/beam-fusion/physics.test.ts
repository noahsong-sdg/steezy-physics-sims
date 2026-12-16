import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBendingSeparation,
  DEFAULT_OPERATING_POINT,
  dtAlphaKinematics,
  dtLabToCmSolidAngleJacobian,
  evaluateAccelerator,
  sampleCrossSectionAndStoppingCurve,
  solveKVBeamEnvelope,
  targetStoppingFormulaKeVM2,
  thickTargetFusionProbability,
  titaniumStoppingCrossSectionKeVM2,
  UNSEPARATED_ION_SPECIES_FRACTIONS,
} from '../../src/studies/beam-fusion/ipr-physics.js';
import {
  DEFAULT_SOTA_PARAMS,
  evaluateSota,
  SOTA_SLIDERS,
} from '../../src/studies/beam-fusion/sota-physics.js';
import {
  FIG15_STATIONARY_ENERGY,
  FIG16_STATIONARY_CURRENT,
  FIG19_ROTATING_ENERGY,
  FIG20_ROTATING_CURRENT,
} from '../../src/studies/beam-fusion/ipr-data.js';
import {atomicStoppingCrossSection, litStoppingCrossSection} from '../../src/studies/marathon/beam/deuteron-stopping.js';
import {E_CHARGE} from '../../src/studies/marathon/reference/physics.js';
import {CHAPTERS, SUBSYSTEM_BY_ID} from '../../src/studies/beam-fusion/chapters.js';
import {COMMISSIONING_STAGES, FRONTIER_FACILITIES, SOTA_ALTERNATIVES} from '../../src/studies/beam-fusion/sota-alternatives.js';

test('90-degree bending magnet separates D+, D2+, and D3+ with exact 1 : sqrt(2) : sqrt(3) Larmor radii', () => {
  const {bendingFieldT, species} = computeBendingSeparation(35, 0.45);
  assert.ok(bendingFieldT > 0.05 && bendingFieldT < 0.25, `expected realistic dipole field (got ${bendingFieldT} T)`);
  assert.equal(species.length, 3);
  const [d1, d2, d3] = species;
  assert.ok(Math.abs(d1!.larmorRadiusM - 0.45) < 1e-12);
  assert.ok(Math.abs(d2!.larmorRadiusM / d1!.larmorRadiusM - Math.SQRT2) < 1e-10);
  assert.ok(Math.abs(d3!.larmorRadiusM / d1!.larmorRadiusM - Math.sqrt(3)) < 1e-10);
  assert.equal(d1!.transmitted, true);
  assert.equal(d2!.transmitted, false);
  assert.equal(d3!.transmitted, false);
});

test('Geant4 v11.4.0 ICRU49 stopping parity with deuteron-stopping.ts (< 1e-6) and NIST PSTAR Titanium peak', () => {
  for (const eKeV of [5, 20, 50, 100, 150, 200, 250, 400]) {
    // LiT (1:1) formula-unit parity against Marathon litStoppingCrossSection
    const litOurs = targetStoppingFormulaKeVM2(eKeV, 'lit-comparison', 1.0);
    const litRef = litStoppingCrossSection(eKeV).totalKeVM2;
    const relLiT = Math.abs(litOurs - litRef) / litRef;
    assert.ok(relLiT < 1e-6, `LiT stopping mismatch at ${eKeV} keV: rel=${relLiT}`);

    // Pure Li (tRatio=0) parity against atomicStoppingCrossSection(e, 3, 7)
    const liOurs = targetStoppingFormulaKeVM2(eKeV, 'lit-comparison', 0);
    const liRef = atomicStoppingCrossSection(eKeV, 3, 7).totalKeVM2;
    const relLi = Math.abs(liOurs - liRef) / liRef;
    assert.ok(relLi < 1e-6, `Li stopping mismatch at ${eKeV} keV: rel=${relLi}`);

    // Tritium (H/T) parity extracted from TiT difference S(TiT_1) - S(TiT_0)
    const tOurs = targetStoppingFormulaKeVM2(eKeV, 'rotating-tit', 1.0) - targetStoppingFormulaKeVM2(eKeV, 'rotating-tit', 0);
    const tRef = atomicStoppingCrossSection(eKeV, 1, 3).totalKeVM2;
    const relT = Math.abs(tOurs - tRef) / tRef;
    assert.ok(relT < 1e-6, `Tritium stopping mismatch at ${eKeV} keV: rel=${relT}`);
  }

  // Verify Z=22 Titanium ICRU49 electronic + Ziegler universal nuclear stopping peak against NIST PSTAR
  // NIST PSTAR (ICRU 49) Ti proton peak is 394.8 MeV*cm^2/g = 31.38 eV/(1e15 at/cm^2) at ~180-200 keV D+
  let peakEV1e15 = 0;
  let peakEnergyKeV = 0;
  for (let e = 20; e <= 300; e += 2) {
    const sTi = titaniumStoppingCrossSectionKeVM2(e);
    assert.ok(sTi.electronicKeVM2 > 0 && sTi.nuclearKeVM2 > 0);
    const ev1e15 = sTi.electronicKeVM2 * 1e22;
    if (ev1e15 > peakEV1e15) {
      peakEV1e15 = ev1e15;
      peakEnergyKeV = e;
    }
  }
  assert.ok(peakEV1e15 > 29.0 && peakEV1e15 < 32.5, `expected ICRU49 Ti electronic peak ~31 eV/(1e15 at/cm^2), got ${peakEV1e15}`);
  assert.ok(peakEnergyKeV >= 160 && peakEnergyKeV <= 200, `expected Ti deuteron Bragg peak at 160-200 keV, got ${peakEnergyKeV}`);
  // Nuclear stopping monotonically decreases above 10 keV
  assert.ok(titaniumStoppingCrossSectionKeVM2(10).nuclearKeVM2 > titaniumStoppingCrossSectionKeVM2(250).nuclearKeVM2);
});

test('exact 2-body D(T,n)alpha kinematics at 150 deg backward and solid-angle Jacobian conservation (< 1e-4)', () => {
  const k0 = dtAlphaKinematics(0, 150);
  const k250 = dtAlphaKinematics(250, 150);

  // At 250 keV and theta_alpha = 150 deg: backward alpha ~2.686 MeV, associated forward neutron ~15.153 MeV
  assert.ok(k250.alphaEnergyMeV >= 2.65 && k250.alphaEnergyMeV <= 2.72, `expected E_alpha ~2.686 MeV, got ${k250.alphaEnergyMeV}`);
  assert.ok(k250.neutronEnergyMeV >= 15.10 && k250.neutronEnergyMeV <= 15.20, `expected E_n ~15.153 MeV, got ${k250.neutronEnergyMeV}`);
  // Exact energy conservation: E_alpha + E_n = Q + E_D
  assert.ok(Math.abs((k250.alphaEnergyMeV + k250.neutronEnergyMeV) - (k0.alphaEnergyMeV + k0.neutronEnergyMeV + 0.25)) < 1e-12);
  // Correct kinematic sign: backward alpha loses energy, forward partner neutron gains energy
  assert.ok(k250.alphaEnergyMeV < k0.alphaEnergyMeV);
  assert.ok(k250.neutronEnergyMeV > k0.neutronEnergyMeV);

  // Backward kinematic de-focusing (J(150) < 1) vs forward focusing (J(0) > 1)
  assert.ok(k250.labToCmJacobian < 1.0 && k250.anisotropyFactor > 1.0);
  assert.ok(dtLabToCmSolidAngleJacobian(250, 0) > 1.0);

  // Total solid-angle conservation: integral_0^pi J(theta) * (sin(theta)/2) dtheta = 1
  for (const eD of [50, 150, 250, 400]) {
    const n = 200;
    const h = Math.PI / n;
    let integral = 0;
    for (let i = 0; i <= n; i++) {
      const thetaRad = i * h;
      const w = i === 0 || i === n ? 1 : i % 2 === 0 ? 2 : 4;
      const j = dtLabToCmSolidAngleJacobian(eD, (thetaRad * 180) / Math.PI);
      integral += w * j * (Math.sin(thetaRad) / 2);
    }
    integral *= h / 3;
    assert.ok(Math.abs(integral - 1) < 1e-4, `Jacobian conservation violated at ${eD} keV: integral=${integral}`);
  }

  // Thick-target reaction-weighted AAD anisotropy at 250 keV should be ~1.19-1.22
  const res = evaluateAccelerator(DEFAULT_OPERATING_POINT);
  assert.ok(res.aadAnisotropyFactor > 1.15 && res.aadAnisotropyFactor < 1.26, `expected thick-target A_aniso ~1.20, got ${res.aadAnisotropyFactor}`);
  const isotropicRate = res.neutronYieldNS * (1.0 / (200 * 200) / (4 * Math.PI));
  assert.ok(Math.abs(res.aadAlphaRateHz - isotropicRate / res.aadAnisotropyFactor) < 1e-9);
});

test('multi-figure agreement against Vala et al. (2025) Figs. 15, 16, 19, and 20', () => {
  // Fig. 20: rotating 270 Ci TiT at 250 keV, 8 mA (measured peak 1.44e12 n/s, continuous avg 1.20e12 n/s)
  const res250 = evaluateAccelerator(DEFAULT_OPERATING_POINT);
  const fig20At8mA = FIG20_ROTATING_CURRENT[FIG20_ROTATING_CURRENT.length - 1]!.y;
  const relFig20 = Math.abs(res250.neutronYieldNS - fig20At8mA) / fig20At8mA;
  assert.ok(relFig20 < 0.20, `Fig. 20 (250 keV, 8 mA) relative error ${(relFig20 * 100).toFixed(1)}% exceeded 20%`);
  assert.equal(res250.necStageVoltageKV, 62.5);
  assert.ok(res250.stoppingRangeUm > 1.2 && res250.stoppingRangeUm < 2.5, `expected TiT 250 keV range ~1.7 um, got ${res250.stoppingRangeUm}`);
  assert.ok(res250.deadLayerUm > 0.1 && res250.deadLayerUm < 0.6);

  // Linear current scaling
  const half = evaluateAccelerator({...DEFAULT_OPERATING_POINT, beamCurrentMA: 4.0});
  assert.ok(Math.abs(res250.neutronYieldNS / half.neutronYieldNS - 2.0) < 1e-12);

  // Monotonic energy growth across 100 -> 250 keV
  const p100 = thickTargetFusionProbability(100, 'rotating-tit', 1.5).probability;
  const p250 = thickTargetFusionProbability(250, 'rotating-tit', 1.5).probability;
  assert.ok(p250 > p100 * 3, '250 keV thick-target yield must substantially exceed 100 keV');

  // Fig. 19: rotating 270 Ci TiT energy sweep (125-225 keV, ~8 mA)
  const fig19Series8mA = FIG19_ROTATING_ENERGY[2]!.points;
  let sumAbsErr19 = 0;
  for (const pt of fig19Series8mA) {
    const modelY = (8e-3 / E_CHARGE) * thickTargetFusionProbability(pt.x, 'rotating-tit', 1.5).probability;
    const relErr = Math.abs(modelY - pt.y) / pt.y;
    sumAbsErr19 += relErr;
    assert.ok(relErr < 0.50, `Fig. 19 at ${pt.x} keV off by ${(relErr * 100).toFixed(1)}%`);
  }
  const meanErr19 = sumAbsErr19 / fig19Series8mA.length;
  assert.ok(meanErr19 < 0.42, `Fig. 19 mean error ${(meanErr19 * 100).toFixed(1)}% too high`);

  // Fig. 15: stationary 48.6 Ci TiT energy sweep (100-150 keV, 0.75 mA)
  for (const pt of FIG15_STATIONARY_ENERGY) {
    const modelY = (0.75e-3 / E_CHARGE) * thickTargetFusionProbability(pt.x, 'stationary-tit', 1.5).probability;
    const relErr = Math.abs(modelY - pt.y) / pt.y;
    assert.ok(relErr < 0.40, `Fig. 15 at ${pt.x} keV off by ${(relErr * 100).toFixed(1)}%`);
  }

  // Fig. 16: stationary 48.6 Ci TiT current sweep (200 keV, 1.75-3.0 mA)
  for (const pt of FIG16_STATIONARY_CURRENT) {
    const modelY = ((pt.x * 1e-3) / E_CHARGE) * thickTargetFusionProbability(200, 'stationary-tit', 1.5).probability;
    const relErr = Math.abs(modelY - pt.y) / pt.y;
    assert.ok(relErr < 0.25, `Fig. 16 at ${pt.x} mA off by ${(relErr * 100).toFixed(1)}%`);
  }
});

test('rotating target spreads heat flux, unseparated D+/D2+/D3+ lowers beamQ, and wallPlugQ < beamQ', () => {
  const rot = evaluateAccelerator({...DEFAULT_OPERATING_POINT, targetMode: 'rotating-tit', massSeparationEnabled: true});
  const stat = evaluateAccelerator({...DEFAULT_OPERATING_POINT, targetMode: 'stationary-tit', massSeparationEnabled: true});
  assert.ok(rot.effectiveHeatFluxMWm2 < stat.effectiveHeatFluxMWm2 / 10, 'rotation must cut effective heat flux by >10x');

  // Verify unseparated species fractions sum to 1 (78.6% : 16.4% : 5.0%)
  const fracSum = UNSEPARATED_ION_SPECIES_FRACTIONS.d1 + UNSEPARATED_ION_SPECIES_FRACTIONS.d2 + UNSEPARATED_ION_SPECIES_FRACTIONS.d3;
  assert.ok(Math.abs(fracSum - 1.0) < 1e-12);

  const unsep = evaluateAccelerator({...DEFAULT_OPERATING_POINT, massSeparationEnabled: false});
  assert.ok(unsep.unseparatedHeatPenaltyW > 400, 'bypassing 90-degree separator must dump extra molecular heat');
  assert.ok(unsep.beamPowerW > rot.beamPowerW);

  // Explicit D2+ (E/2, x2 deuterons) + D3+ (E/3, x3 deuterons) yield verification
  const d1A = DEFAULT_OPERATING_POINT.beamCurrentMA * 1e-3;
  const totalUnsepA = d1A / UNSEPARATED_ION_SPECIES_FRACTIONS.d1;
  const d2A = totalUnsepA * UNSEPARATED_ION_SPECIES_FRACTIONS.d2;
  const d3A = totalUnsepA * UNSEPARATED_ION_SPECIES_FRACTIONS.d3;
  const pE = thickTargetFusionProbability(250, 'rotating-tit', 1.5).probability;
  const pE2 = thickTargetFusionProbability(125, 'rotating-tit', 1.5).probability;
  const pE3 = thickTargetFusionProbability(250 / 3, 'rotating-tit', 1.5).probability;
  const expectedYield = (d1A / E_CHARGE) * pE + 2 * (d2A / E_CHARGE) * pE2 + 3 * (d3A / E_CHARGE) * pE3;
  assert.ok(Math.abs(unsep.neutronYieldNS - expectedYield) / expectedYield < 1e-12);
  // Molecular ions deliver worse fusion yield per watt of beam heating
  assert.ok(unsep.beamQ < rot.beamQ, 'unseparated beam must have lower beamQ due to E/2 and E/3 molecular penalty');

  // Distinguish beamQ from true wallPlugQ (88% HVPS + 18 kW auxiliary plant load)
  const expectedWallW = rot.beamPowerW / 0.88 + 18_000;
  assert.ok(Math.abs(rot.wallPowerW - expectedWallW) < 1e-9);
  assert.ok(Math.abs(rot.beamQ - rot.fusionPowerW / rot.beamPowerW) < 1e-15);
  assert.ok(Math.abs(rot.wallPlugQ - rot.fusionPowerW / rot.wallPowerW) < 1e-15);
  assert.ok(rot.wallPlugQ < rot.beamQ * 0.2, 'wall-plug Q must be far below beam-target Q');
});

test('LiT comparison clamps stoichiometry to T/Li <= 1.0 and uses zero TiO2 dead layer', () => {
  const s10 = targetStoppingFormulaKeVM2(200, 'lit-comparison', 1.0);
  const s15 = targetStoppingFormulaKeVM2(200, 'lit-comparison', 1.5);
  const s20 = targetStoppingFormulaKeVM2(200, 'lit-comparison', 2.0);
  assert.equal(s15, s10, 'LiT stopping must clamp T/Li > 1.0 to 1.0');
  assert.equal(s20, s10, 'LiT stopping must clamp T/Li > 1.0 to 1.0');

  const p10 = thickTargetFusionProbability(250, 'lit-comparison', 1.0);
  const p15 = thickTargetFusionProbability(250, 'lit-comparison', 1.5);
  assert.equal(p10.deadLayerUm, 0);
  assert.equal(p15.probability, p10.probability, 'LiT thick-target probability must clamp T/Li to <= 1.0');
  assert.equal(p15.rangeUm, p10.rangeUm);

  const sim10 = evaluateAccelerator({...DEFAULT_OPERATING_POINT, targetMode: 'lit-comparison', tritiumRatio: 1.0});
  const sim18 = evaluateAccelerator({...DEFAULT_OPERATING_POINT, targetMode: 'lit-comparison', tritiumRatio: 1.8});
  assert.equal(sim18.neutronYieldNS, sim10.neutronYieldNS);
  assert.equal(sim10.deadLayerUm, 0);
  // Lower-Z LiT stops deuterons more gently than TiT, yielding more neutrons per mA
  const simTiT = evaluateAccelerator(DEFAULT_OPERATING_POINT);
  assert.ok(sim10.neutronYieldNS > simTiT.neutronYieldNS * 1.5);
});

test('every guided walkthrough chapter references valid subsystems and a valid Socratic defense answer', () => {
  assert.ok(CHAPTERS.length >= 6, `expected >= 6 walkthrough chapters, got ${CHAPTERS.length}`);
  for (const ch of CHAPTERS) {
    assert.ok(SUBSYSTEM_BY_ID.has(ch.focusId), `missing focus subsystem ${ch.focusId}`);
    for (const id of ch.highlightIds) assert.ok(SUBSYSTEM_BY_ID.has(id), `missing highlight subsystem ${id}`);
    assert.ok(ch.defense.correctIndex >= 0 && ch.defense.correctIndex < ch.defense.options.length);
  }
});

test('Modern SOTA alternatives, commissioning stages, and frontier facilities are internally consistent', () => {
  assert.equal(SOTA_ALTERNATIVES.length, 6);
  for (const alt of SOTA_ALTERNATIVES) {
    assert.ok(SUBSYSTEM_BY_ID.has(alt.replacesId), `invalid SOTA replacesId ${alt.replacesId}`);
  }
  assert.equal(COMMISSIONING_STAGES.length, 5);
  for (const st of COMMISSIONING_STAGES) {
    assert.ok(SUBSYSTEM_BY_ID.has(st.focusId), `invalid commissioning focusId ${st.focusId}`);
  }
  assert.ok(FRONTIER_FACILITIES.length >= 6);
  for (let i = 1; i < FRONTIER_FACILITIES.length; i++) {
    assert.ok(FRONTIER_FACILITIES[i]!.yieldNS >= FRONTIER_FACILITIES[i - 1]!.yieldNS, 'frontier facilities should be sorted by yield');
  }
});

test('coupled target thermal conduction, rotating flash heating, and TiT Arrhenius desorption cliff', () => {
  const rot = evaluateAccelerator({...DEFAULT_OPERATING_POINT, targetMode: 'rotating-tit'});
  const stat = evaluateAccelerator({...DEFAULT_OPERATING_POINT, targetMode: 'stationary-tit'});

  // Surface temp equals bulk + transient flash heating
  assert.ok(Math.abs(rot.targetSurfaceTempC - (rot.targetBulkTempC + rot.targetFlashTempC)) < 1e-12);
  assert.ok(Math.abs(stat.targetSurfaceTempC - (stat.targetBulkTempC + stat.targetFlashTempC)) < 1e-12);
  assert.ok(rot.targetFlashTempC > 15 && rot.targetFlashTempC < 90, `expected realistic rotating flash heating, got ${rot.targetFlashTempC} C`);
  assert.equal(stat.targetFlashTempC, 0, 'stationary target has no rotating flash component');

  // Rotating TiT at 250 kV / 8 mA stays well below 200 C ('safe') with ~8-14 h half-life
  assert.ok(rot.targetSurfaceTempC < 180, `expected rotating TiT < 180 C, got ${rot.targetSurfaceTempC} C`);
  assert.equal(rot.desorptionRegime, 'safe');
  assert.ok(rot.targetHalfLifeHours >= 8 && rot.targetHalfLifeHours <= 14, `expected rotating TiT half-life 8-14 h, got ${rot.targetHalfLifeHours} h`);

  // Stationary TiT at 250 kV / 8 mA crosses the 200 C desorption cliff with < 0.5 h half-life
  assert.ok(stat.targetSurfaceTempC > 200, `expected stationary TiT > 200 C, got ${stat.targetSurfaceTempC} C`);
  assert.equal(stat.desorptionRegime, 'cliff');
  assert.ok(stat.targetHalfLifeHours < 0.5, `expected stationary TiT half-life < 0.5 h, got ${stat.targetHalfLifeHours} h`);

  // High power drives rotating TiT smoothly through 'elevated' (180-200 C) into 'cliff' (>200 C)
  const elevatedRot = evaluateAccelerator({...DEFAULT_OPERATING_POINT, accelKV: 300, beamCurrentMA: 18, targetMode: 'rotating-tit'});
  assert.ok(elevatedRot.targetSurfaceTempC > 180 && elevatedRot.targetSurfaceTempC <= 200);
  assert.equal(elevatedRot.desorptionRegime, 'elevated');
  assert.ok(elevatedRot.targetHalfLifeHours < rot.targetHalfLifeHours * 0.25);

  const hotRot = evaluateAccelerator({
    ...DEFAULT_OPERATING_POINT,
    accelKV: 300,
    beamCurrentMA: 20,
    massSeparationEnabled: false,
    targetMode: 'rotating-tit',
  });
  assert.ok(hotRot.targetSurfaceTempC > 200, `expected overdriven rotating TiT > 200 C, got ${hotRot.targetSurfaceTempC} C`);
  assert.equal(hotRot.desorptionRegime, 'cliff');
  assert.ok(hotRot.targetHalfLifeHours < rot.targetHalfLifeHours * 0.05, 'Arrhenius cliff must sharply collapse target half-life');
});

test('1D KV space-charge envelope & solenoid/extraction optics peak near 150 A / 30 kV and scrape on detune', () => {
  const nom = evaluateAccelerator({
    ...DEFAULT_OPERATING_POINT,
    extractionKV: 30,
    solenoidA: 150,
    accelKV: 250,
    beamCurrentMA: 8.0,
  });

  assert.equal(nom.columnTransmission, 1.0, 'nominal 150 A / 30 kV must transmit 100% through NEC column');
  assert.equal(nom.effectiveBeamCurrentMA, 8.0);
  assert.ok(Math.abs(nom.beamSpotAreaCM2 - 0.628) < 0.03, `expected nominal spot area ~0.628 cm^2, got ${nom.beamSpotAreaCM2}`);
  assert.ok(nom.beamSpotRadiusMm > 4.2 && nom.beamSpotRadiusMm < 4.7, `expected nominal spot radius ~4.47 mm, got ${nom.beamSpotRadiusMm}`);
  assert.ok(nom.generalizedPerveance > 1.0e-3 && nom.generalizedPerveance < 2.0e-3, `expected K ~1.41e-3 at 8 mA / 30 kV, got ${nom.generalizedPerveance}`);

  // Detuning solenoid below and above 150 A causes aperture scraping and larger target spot
  const lowSol = evaluateAccelerator({...DEFAULT_OPERATING_POINT, solenoidA: 100});
  const highSol = evaluateAccelerator({...DEFAULT_OPERATING_POINT, solenoidA: 200});
  assert.ok(lowSol.columnTransmission < 0.6, `expected low solenoid scraping, got T=${lowSol.columnTransmission}`);
  assert.ok(highSol.columnTransmission < 0.6, `expected high solenoid scraping, got T=${highSol.columnTransmission}`);
  assert.ok(lowSol.beamSpotAreaCM2 > nom.beamSpotAreaCM2 * 3);
  assert.ok(highSol.beamSpotAreaCM2 > nom.beamSpotAreaCM2 * 3);
  assert.ok(lowSol.effectiveBeamCurrentMA < nom.effectiveBeamCurrentMA);
  assert.ok(lowSol.neutronYieldNS < nom.neutronYieldNS);

  // Detuning extraction voltage away from 30 kV causes envelope blowup and scraping
  const lowExt = evaluateAccelerator({...DEFAULT_OPERATING_POINT, extractionKV: 15});
  const highExt = evaluateAccelerator({...DEFAULT_OPERATING_POINT, extractionKV: 40});
  assert.ok(lowExt.columnTransmission < 0.5, `expected low extraction scraping, got T=${lowExt.columnTransmission}`);
  assert.ok(highExt.columnTransmission < 1.0, `expected high extraction scraping, got T=${highExt.columnTransmission}`);
  assert.ok(lowExt.beamSpotAreaCM2 > nom.beamSpotAreaCM2 * 2);
  assert.ok(highExt.beamSpotAreaCM2 > nom.beamSpotAreaCM2 * 2);

  // Direct check on solveKVBeamEnvelope perveance scaling K ~ I / V^(3/2)
  const kv1 = solveKVBeamEnvelope(30, 150, 250, 8);
  const kv2 = solveKVBeamEnvelope(30, 150, 250, 4);
  const kv3 = solveKVBeamEnvelope(15, 150, 250, 8);
  assert.ok(Math.abs(kv1.generalizedPerveance / kv2.generalizedPerveance - 2.0) < 1e-12);
  assert.ok(Math.abs(kv3.generalizedPerveance / kv1.generalizedPerveance - Math.pow(2, 1.5)) < 1e-12);
});

test('cross-section vs. stopping curve sampler peaks near 110 keV (~5 barn) across 10-320 keV', () => {
  const titCurve = sampleCrossSectionAndStoppingCurve('rotating-tit', 1.5, 64);
  const litCurve = sampleCrossSectionAndStoppingCurve('lit-comparison', 1.0, 64);

  assert.equal(titCurve.length, 64);
  assert.equal(titCurve[0]!.energyKeV, 10);
  assert.equal(titCurve[titCurve.length - 1]!.energyKeV, 320);

  let peakSigma = 0;
  let peakEnergy = 0;
  for (let i = 0; i < titCurve.length; i++) {
    const pt = titCurve[i]!;
    assert.ok(pt.sigmaBarn > 0 && pt.stoppingEV1e15 > 0 && pt.yieldIntegrand > 0);
    if (pt.sigmaBarn > peakSigma) {
      peakSigma = pt.sigmaBarn;
      peakEnergy = pt.energyKeV;
    }
    // LiT has lower stopping power than TiT at every energy
    assert.ok(litCurve[i]!.stoppingEV1e15 < pt.stoppingEV1e15);
  }
  assert.ok(peakEnergy >= 100 && peakEnergy <= 120, `expected D-T resonance peak near ~110 keV, got ${peakEnergy} keV`);
  assert.ok(peakSigma >= 4.7 && peakSigma <= 5.3, `expected D-T peak ~5.0 barn, got ${peakSigma} barn`);
});

test('all 6 quantitative SOTA mini-solvers satisfy core physics scaling laws', () => {
  const iprOp = DEFAULT_OPERATING_POINT;
  const iprRes = evaluateAccelerator(iprOp);

  // Every SOTA alternative has slider specs, defaults, and finite evaluation outputs
  for (const alt of SOTA_ALTERNATIVES) {
    const sliders = SOTA_SLIDERS[alt.id];
    const defaults = DEFAULT_SOTA_PARAMS[alt.id];
    assert.ok(sliders.length >= 2 && sliders.length <= 3, `expected 2-3 sliders for ${alt.id}`);
    const ev = evaluateSota(alt.id, defaults, iprRes, iprOp);
    assert.equal(ev.sotaId, alt.id);
    assert.ok(Number.isFinite(ev.yieldVsIprRatio) && ev.yieldVsIprRatio > 0);
    assert.ok(ev.kpis.length >= 3);
    assert.ok(ev.headlineMetric.length > 0 && ev.headlineValue.length > 0 && ev.comparisonNote.length > 0);
    assert.ok(
      Number.isFinite(ev.fx.intensity) &&
        Number.isFinite(ev.fx.lengthScale) &&
        Number.isFinite(ev.fx.rateScale) &&
        Number.isFinite(ev.fx.anisotropy) &&
        Number.isFinite(ev.fx.polProduct),
    );
  }

  // 1. spin-polarized: polD=polT=1 -> yieldVsIprRatio === 1.5, eq/polar === 2.5, polProduct === 1
  const spMax = evaluateSota('spin-polarized', {polD: 1, polT: 1, cryoTempK: 4.0}, iprRes, iprOp);
  const spZero = evaluateSota('spin-polarized', {polD: 0, polT: 0, cryoTempK: 4.0}, iprRes, iprOp);
  assert.ok(Math.abs(spMax.yieldVsIprRatio - 1.5) < 1e-12, `expected 1.5x polarized gain, got ${spMax.yieldVsIprRatio}`);
  assert.ok(Math.abs(spMax.metrics.eqToPolarRatio! - 2.5) < 1e-12);
  assert.equal(spMax.fx.polProduct, 1.0);
  assert.ok(Math.abs(spZero.yieldVsIprRatio - 1.0) < 1e-12);
  assert.ok(Math.abs(spZero.metrics.eqToPolarRatio! - 1.0) < 1e-12);

  // 2. gas-target: higher pressure strictly shortens stopping length and fx.lengthScale
  const gasLo = evaluateSota('gas-target', {...DEFAULT_SOTA_PARAMS['gas-target'], pressureMbar: 6}, iprRes, iprOp);
  const gasHi = evaluateSota('gas-target', {...DEFAULT_SOTA_PARAMS['gas-target'], pressureMbar: 24}, iprRes, iprOp);
  assert.ok(gasHi.metrics.stoppingLengthM! < gasLo.metrics.stoppingLengthM! * 0.3);
  assert.ok(gasHi.fx.lengthScale < gasLo.fx.lengthScale);
  const gasHiFlow = evaluateSota('gas-target', {...DEFAULT_SOTA_PARAMS['gas-target'], gasFlowGS: 4.0}, iprRes, iprOp);
  const gasLoFlow = evaluateSota('gas-target', {...DEFAULT_SOTA_PARAMS['gas-target'], gasFlowGS: 1.0}, iprRes, iprOp);
  assert.ok(gasHiFlow.metrics.deltaTGasK! < gasLoFlow.metrics.deltaTGasK! * 0.3);

  // 3. liquid-lit: higher jet velocity increases centrifugal pressure & fx.rateScale and Geant4 LiT outperforms TiT
  const liSlow = evaluateSota('liquid-lit', {...DEFAULT_SOTA_PARAMS['liquid-lit'], jetVelocityMS: 8}, iprRes, iprOp);
  const liFast = evaluateSota('liquid-lit', {...DEFAULT_SOTA_PARAMS['liquid-lit'], jetVelocityMS: 22}, iprRes, iprOp);
  assert.ok(liFast.metrics.pCentPa! > liSlow.metrics.pCentPa! * 6);
  assert.ok(liFast.fx.rateScale > liSlow.fx.rateScale);
  assert.ok(liFast.yieldVsIprRatio > 1.5, `expected Geant4 LiT vs TiT gain > 1.5x, got ${liFast.yieldVsIprRatio}`);

  // 4. rfq-linac: higher vane voltage increases Kilpatrick ratio; higher beam current boosts RF-to-beam efficiency & yield
  const rfqLoV = evaluateSota('rfq-linac', {...DEFAULT_SOTA_PARAMS['rfq-linac'], vaneVoltageKV: 50}, iprRes, iprOp);
  const rfqHiV = evaluateSota('rfq-linac', {...DEFAULT_SOTA_PARAMS['rfq-linac'], vaneVoltageKV: 85}, iprRes, iprOp);
  assert.ok(rfqHiV.metrics.kilpatrickRatio! > rfqLoV.metrics.kilpatrickRatio!);
  const rfqLoI = evaluateSota('rfq-linac', {...DEFAULT_SOTA_PARAMS['rfq-linac'], beamCurrentMA: 10}, iprRes, iprOp);
  const rfqHiI = evaluateSota('rfq-linac', {...DEFAULT_SOTA_PARAMS['rfq-linac'], beamCurrentMA: 50}, iprRes, iprOp);
  assert.ok(rfqHiI.metrics.rfToBeamEffPct! > rfqLoI.metrics.rfToBeamEffPct!);
  assert.ok(rfqHiI.yieldVsIprRatio > rfqLoI.yieldVsIprRatio * 4);

  // 5. sic-hvps: higher switching frequency sharply cuts stored arc energy (~25 J at 60 Hz -> ~0.15 J at 100 kHz)
  const sicLoF = evaluateSota('sic-hvps', {...DEFAULT_SOTA_PARAMS['sic-hvps'], switchFreqKHz: 0.1, accelKV: 300}, iprRes, iprOp);
  const sicHiF = evaluateSota('sic-hvps', {...DEFAULT_SOTA_PARAMS['sic-hvps'], switchFreqKHz: 100, accelKV: 300}, iprRes, iprOp);
  assert.ok(sicHiF.metrics.storedArcEnergyJ! < sicLoF.metrics.storedArcEnergyJ! * 0.05);
  assert.ok(sicHiF.metrics.storedArcEnergyJ! > 0.10 && sicHiF.metrics.storedArcEnergyJ! < 0.25);
  assert.ok(sicHiF.metrics.ref60HzEnergyJ! > 20 && sicHiF.metrics.ref60HzEnergyJ! < 30);

  // 6. halbach-pm: cuts HV deck kVA from 30 kVA to ~7-9 kVA; larger distance lowers neutron fluence as 1/d^2
  const pmNear = evaluateSota('halbach-pm', {...DEFAULT_SOTA_PARAMS['halbach-pm'], targetDistanceM: 1.5}, iprRes, iprOp);
  const pmFar = evaluateSota('halbach-pm', {...DEFAULT_SOTA_PARAMS['halbach-pm'], targetDistanceM: 3.0}, iprRes, iprOp);
  assert.ok(pmNear.metrics.deckLoadKVA! >= 7 && pmNear.metrics.deckLoadKVA! <= 9);
  assert.ok(Math.abs(pmNear.metrics.fluxNCm2S! / pmFar.metrics.fluxNCm2S! - 4.0) < 1e-12);
  assert.ok(pmFar.metrics.smcoLifeYr! > pmNear.metrics.smcoLifeYr! * 3.9);
});

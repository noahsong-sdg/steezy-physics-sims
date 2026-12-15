import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBendingSeparation,
  DEFAULT_OPERATING_POINT,
  evaluateAccelerator,
  thickTargetFusionProbability,
} from '../../src/studies/beam-fusion/ipr-physics.js';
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

test('thick-target rotating TiT physics tracks Vala et al. Fig. 20 (250 keV, 8 mA ~ 1.4e12 n/s)', () => {
  const res = evaluateAccelerator(DEFAULT_OPERATING_POINT);
  assert.ok(res.neutronYieldNS > 8e11 && res.neutronYieldNS < 2.2e12, `expected ~1.4e12 n/s, got ${res.neutronYieldNS}`);
  assert.equal(res.necStageVoltageKV, 62.5);
  assert.ok(res.stoppingRangeUm > 1.0 && res.stoppingRangeUm < 6.0);
  // Linear current scaling
  const half = evaluateAccelerator({...DEFAULT_OPERATING_POINT, beamCurrentMA: 4.0});
  assert.ok(Math.abs(res.neutronYieldNS / half.neutronYieldNS - 2.0) < 1e-12);
  // Monotonic energy growth across 100 -> 250 keV
  const p100 = thickTargetFusionProbability(100, 'rotating-tit', 1.5).probability;
  const p250 = thickTargetFusionProbability(250, 'rotating-tit', 1.5).probability;
  assert.ok(p250 > p100 * 3, '250 keV thick-target yield must substantially exceed 100 keV');
});

test('rotating target spreads heat flux and disabling 90-degree mass separation adds heat penalty', () => {
  const rot = evaluateAccelerator({...DEFAULT_OPERATING_POINT, targetMode: 'rotating-tit', massSeparationEnabled: true});
  const stat = evaluateAccelerator({...DEFAULT_OPERATING_POINT, targetMode: 'stationary-tit', massSeparationEnabled: true});
  assert.ok(rot.effectiveHeatFluxMWm2 < stat.effectiveHeatFluxMWm2 / 10, 'rotation must cut effective heat flux by >10x');

  const unsep = evaluateAccelerator({...DEFAULT_OPERATING_POINT, massSeparationEnabled: false});
  assert.ok(unsep.unseparatedHeatPenaltyW > 400, 'bypassing 90-degree separator must dump extra molecular heat');
  assert.ok(unsep.beamPowerW > rot.beamPowerW);
});

test('every guided walkthrough chapter references valid subsystems and a valid Socratic defense answer', () => {
  assert.equal(CHAPTERS.length, 10);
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

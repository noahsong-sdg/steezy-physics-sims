import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILT_MAGNET_ROWS, CORNER_ROWS, FIELD_SCALING_ROWS, FRONTIER_600, MAGNET_ARCHITECTURES, NI_TAU_ROWS } from '../../src/studies/smes/smes-data.js';
import { carnotWallPowerFactor, converterCostUSD, DEFAULT_EXPLORER_SCENARIO, evaluateExplorerScenario, greenStraussBuiltMagnetM, magneticEnergyDensityMJm3, magneticPressureMPa, nbtiSystemTotalM, niSupply, requiredStoredEnergyMJ, shieldRelease, simulateClusterTrace, usableFraction } from '../../src/studies/smes/smes-model.js';
const close = (actual: number | null, expected: number, tolerance = 1e-10): void => { assert.notEqual(actual, null); assert.ok(Math.abs(actual! - expected) <= tolerance, `${actual} ≠ ${expected}`); };

test('magnetic field energy, pressure and current-window identities preserve units', () => {
  close(magneticEnergyDensityMJm3(6), 14.32394487827058);
  close(magneticPressureMPa(6), magneticEnergyDensityMJm3(6));
  close(magneticEnergyDensityMJm3(12), 4 * magneticEnergyDensityMJm3(6));
  close(usableFraction(.59), .6519);
  close(requiredStoredEnergyMJ(19.7, .59, 1.5) * usableFraction(.59), 19.7 * 1.5);
  assert.throws(() => usableFraction(1), RangeError);
  assert.throws(() => usableFraction(-.1), RangeError);
});

test('converter and cryogenic formulas have explicit engineering units', () => {
  close(converterCostUSD(19000, 19000 * 1.68), 175 * 19000 + 75 * 19000 * 1.68);
  close(carnotWallPowerFactor(20, 315, .2), 73.75);
  close(carnotWallPowerFactor(4.2), 74);
  assert.throws(() => converterCostUSD(20, 19), RangeError);
  assert.throws(() => carnotWallPowerFactor(315), RangeError);
});

test('built-magnet formula and replacement identity retain central anchors', () => {
  close(greenStraussBuiltMagnetM(118), 1.56 * .775 * 118 ** .655);
  close(nbtiSystemTotalM(.98), 18.4);
  close(nbtiSystemTotalM(27.5), 55.528);
  close(nbtiSystemTotalM(6.7), 26.408);
  close(nbtiSystemTotalM(112.6), 174.668);
  assert.equal(BUILT_MAGNET_ROWS.length, 8);
});

test('NI power boundary and integrated source losses are distinct quantities', () => {
  for (const row of NI_TAU_ROWS) {
    close(row.x, 19.2 * row.tauS / (2 * 25));
    const result = niSupply(row.x, 25, row.tauS);
    close(result.maxPowerMW!, 25 / (2 * row.tauS));
    assert.equal(result.feasible, row.x <= .25);
    if (result.feasible) {
      close(result.z!, (1 - Math.sqrt(1 - 4 * row.x)) / 2);
      close(result.lossOverSupplied!, result.z! / (1 - result.z!));
    }
  }
  assert.equal(niSupply(.25).feasible, true);
  close(niSupply(.25).lossOverSupplied!, 1);
  assert.equal(niSupply(.250001).feasible, false);
  assert.equal(niSupply(.1).maxPowerMW, null);
  assert.throws(() => niSupply(-1), RangeError);
});

test('shield current sag obeys the quadratic energy law', () => {
  close(shieldRelease(.15).energyReleasedFraction, .2775);
  close(shieldRelease(.15).bendingPowerRetained, .85);
  close(shieldRelease(0).energyReleasedFraction, 0);
  close(shieldRelease(1).energyReleasedFraction, 1);
  assert.throws(() => shieldRelease(1.1), RangeError);
});

test('recovered source controller reproduces both full-duty anchors without waveform padding', () => {
  const central = simulateClusterTrace(.2, 1200, .05, { controller: 'source' });
  const compliant = simulateClusterTrace(.05, 1200, .05, { controller: 'source' });
  close(central.energyRangeMJ, 19.72390343427404, 1e-8);
  close(central.peakMW, 16.916433669121094, 1e-8);
  close(central.gridRippleMW, 14.77978127469409, 1e-8);
  close(compliant.energyRangeMJ, 51.34881837186812, 1e-8);
  close(compliant.gridRippleMW, 7.688584552467535, 1e-8);
  assert.equal(central.compliant10MW, false);
  assert.equal(compliant.compliant10MW, true);
  for (let i = 0; i < central.timeS.length; i++) close(central.loadMW[i]! - central.gridMW[i]!, central.storeMW[i]!);
  assert.equal(central.timeS.at(-1), 1199.95);
});

test('exact causal LPF is deterministic and remains separate from source-controller anchors', () => {
  const trace = simulateClusterTrace(.2);
  assert.deepEqual(trace, simulateClusterTrace(.2));
  assert.equal(trace.controller, 'lpf');
  close(trace.energyRangeMJ, 14.55367273914616, 1e-8);
  assert.notEqual(trace.energyRangeMJ.toFixed(1), '19.7');
  for (let i = 0; i < trace.timeS.length; i++) close(trace.loadMW[i]! - trace.gridMW[i]!, trace.storeMW[i]!);
  assert.throws(() => simulateClusterTrace(0), RangeError);
});

test('source scenario tables preserve all architecture and frontier cases', () => {
  assert.equal(CORNER_ROWS.length, 7);
  assert.equal(MAGNET_ARCHITECTURES.filter(a => a.kind === 'costed').length, 12);
  assert.equal(MAGNET_ARCHITECTURES.filter(a => a.kind === 'feasibility').length, 1);
  assert.deepEqual(FIELD_SCALING_ROWS.map(r => r.coldW), [35, 1231, 7442, 14616]);
  assert.equal(FRONTIER_600.sampleCount, 600);
  assert.deepEqual(FRONTIER_600.all, { bottomUp: 26, low: 6, median: 0 });
});

test('explorer anchors and derived sensitivities conserve cost decomposition', () => {
  const base = evaluateExplorerScenario(DEFAULT_EXPLORER_SCENARIO);
  close(base.costs.smes.totalM, 27.3);
  close(base.costs.supercap.totalM, 18.3);
  close(base.costs.lfp.totalM, 9.4);
  close(evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, tapePriceUSDm: 0 }).costs.smes.totalM, 18.6);
  close(base.wallPowerKW, base.coldLossW! * carnotWallPowerFactor(20, 315, .2) / 1000);
  const nearFree = evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, tapePriceUSDm: .0001 });
  assert.ok(Math.abs(nearFree.costs.smes.totalM! - 18.6) < .001);
  const nbti = { ...DEFAULT_EXPLORER_SCENARIO, architectureId: 'nbti-solenoid', fieldT: 5.5, sMin: .87 };
  close(evaluateExplorerScenario(nbti).costs.smes.totalM, 18.4);
  close(evaluateExplorerScenario({ ...nbti, costBasis: 'built-median' }).costs.smes.totalM, 55.5);
  for (const cost of Object.values(base.costs)) if (cost.converterM !== null && cost.storageM !== null && cost.operationsM !== null) close(cost.totalM, cost.converterM + cost.storageM + cost.operationsM);
  const field = evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, fieldT: 7 });
  assert.notEqual(field.costs.smes.totalM, base.costs.smes.totalM);
  assert.ok(field.coldLossW! > base.coldLossW!);
  const floor = evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, sMin: .7 });
  assert.ok(floor.requiredStoredEnergyMJ > base.requiredStoredEnergyMJ);
  assert.ok(floor.storageSideRatingMVA < base.storageSideRatingMVA);
  assert.throws(() => evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, fieldT: 9 }), RangeError);
  assert.throws(() => evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, sMin: 0 }), RangeError);
  assert.equal(evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, architectureId: 'ni-pancake', fieldT: 25 }).costs.smes.totalM, null);
  assert.ok(Number.isFinite(evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, fcHz: .3, tapePriceUSDm: 17 }).costs.smes.totalM));
});

test('full-resolution power integrates to the energy ledger and starts at steady load', () => {
  close(magneticEnergyDensityMJm3(2), 1.5915494309189535);
  const trace = simulateClusterTrace(.2, 2, .001);
  close(trace.loadMW[0]!, trace.gridMW[0]!);
  close(trace.storeMW[0]!, 0);
  close(trace.energyMJ[0]!, 0);
  assert.ok(trace.loadMW[0]! > 20);
  const alpha = -Math.expm1(-2 * Math.PI * .2 * .001);
  for (let i = 1; i < trace.timeS.length; i++) {
    close(trace.gridMW[i]!, trace.gridMW[i - 1]! + alpha * (trace.loadMW[i]! - trace.gridMW[i - 1]!), 1e-12);
    close(trace.energyMJ[i]! - trace.energyMJ[i - 1]!, -trace.storeMW[i]! * .001, 1e-12);
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { MAGNET_ARCHITECTURES } from '../../src/studies/smes/smes-data.js';
import {
  DEFAULT_EXPLORER_SCENARIO,
  adiabaticQuenchMargin,
  carnotCryoWallPowerKW,
  evaluateExplorerScenario,
  niSupply,
  virialSteelMassTonnes,
} from '../../src/studies/smes/smes-model.js';

const close = (actual: number, expected: number, relTol = 1e-10): void => {
  const tol = relTol * Math.max(1, Math.abs(expected));
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tol, `${actual} ≠ ${expected}`);
};

test('Virial theorem lower bound gives ~19.625 t/GJ for 7850 kg/m³ steel at 400 MPa and scales linearly', () => {
  const massPerGJ = virialSteelMassTonnes(1000);
  close(massPerGJ, 7850 / 400); // 19.625 t/GJ
  assert.ok(massPerGJ > 19.6 && massPerGJ < 19.7);
  close(virialSteelMassTonnes(250), massPerGJ / 4);
  close(virialSteelMassTonnes(0), 0);
  assert.throws(() => virialSteelMassTonnes(-10), RangeError);
  assert.throws(() => virialSteelMassTonnes(100, 7850, 0), RangeError);
});

test('Carnot cryo wall power scales sharply with cold-head temperature at equal cold loss', () => {
  const coldLossW = 100;
  const p4k = carnotCryoWallPowerKW(coldLossW, 4.2);
  const p15k = carnotCryoWallPowerKW(coldLossW, 15);
  const p20k = carnotCryoWallPowerKW(coldLossW, 20);
  const p77k = carnotCryoWallPowerKW(coldLossW, 77);
  const p300k = carnotCryoWallPowerKW(coldLossW, 300);

  // 4.2 K wall power must be >> 20 K wall power (> 5x at equal cold load)
  assert.ok(p4k > 5 * p20k, `expected 4.2 K (${p4k} kW) > 5 × 20 K (${p20k} kW)`);
  assert.ok(p4k > p15k && p15k > p20k && p20k > p77k && p77k > 0);
  assert.equal(p300k, 0);
  close(p4k, (coldLossW * ((300 - 4.2) / 4.2)) / 0.18 / 1000);
  assert.throws(() => carnotCryoWallPowerKW(-1, 20), RangeError);
  assert.throws(() => carnotCryoWallPowerKW(10, 0), RangeError);
});

test('all 13 SMES architectures receive physics-bounded Virial, Carnot cryo, and quench margins without mutating null costs', () => {
  assert.equal(MAGNET_ARCHITECTURES.length, 13);
  for (const arch of MAGNET_ARCHITECTURES) {
    const fieldT = arch.fieldT ?? DEFAULT_EXPLORER_SCENARIO.fieldT;
    const sMin = arch.id === 'nbti-solenoid' ? 0.87 : DEFAULT_EXPLORER_SCENARIO.sMin;
    const ev = evaluateExplorerScenario({ ...DEFAULT_EXPLORER_SCENARIO, architectureId: arch.id, fieldT, sMin });

    assert.ok(Number.isFinite(ev.virialSteelMassT) && ev.virialSteelMassT > 0, `${arch.id} virialSteelMassT`);
    close(ev.virialSteelMassT, virialSteelMassTonnes(ev.effectiveStoredEnergyMJ));
    assert.ok(ev.estimatedCryoClass.length > 0, `${arch.id} estimatedCryoClass`);
    assert.ok(Number.isFinite(ev.carnotCryoWallKW) && ev.carnotCryoWallKW >= 0, `${arch.id} carnotCryoWallKW`);
    assert.ok(Number.isFinite(ev.quenchMargin.hotSpotTempK) && ev.quenchMargin.hotSpotTempK > ev.quenchMargin.operatingTempK);
    assert.ok(Number.isFinite(ev.quenchMargin.hotSpotSafetyFactor) && ev.quenchMargin.hotSpotSafetyFactor > 0);

    if (arch.conductor === 'Copper') {
      assert.equal(ev.carnotCryoWallKW, 0);
      assert.equal(ev.quenchMargin.tempMarginK, null);
    } else {
      assert.ok(ev.carnotCryoWallKW > 0, `${arch.id} superconducting cryo wall power > 0`);
      assert.ok(ev.quenchMargin.tempMarginK !== null && ev.quenchMargin.tempMarginK > 0);
    }
    if (arch.id === 'ni-pancake') {
      assert.equal(ev.costs.smes.totalM, null);
      const fast = niSupply((ev.trace.peakMW * 0.1) / (2 * ev.effectiveStoredEnergyMJ), ev.effectiveStoredEnergyMJ, 0.1);
      const slow = niSupply((ev.trace.peakMW * 1.0) / (2 * ev.effectiveStoredEnergyMJ), ev.effectiveStoredEnergyMJ, 1.0);
      assert.equal(fast.feasible, true);
      assert.equal(slow.feasible, false);
    }
  }
});

test('adiabatic quench hot-spot temperature increases monotonically with stored energy', () => {
  const lowE = adiabaticQuenchMargin({ storedEnergyMJ: 40, conductor: 'NbTi', operatingTempK: 4.2, fieldT: 5.5 });
  const highE = adiabaticQuenchMargin({ storedEnergyMJ: 160, conductor: 'NbTi', operatingTempK: 4.2, fieldT: 5.5 });
  assert.ok(highE.hotSpotTempK > lowE.hotSpotTempK);
  assert.ok(highE.hotSpotSafetyFactor < lowE.hotSpotSafetyFactor);
});

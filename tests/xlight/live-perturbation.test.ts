import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_LIVE_FEL_INPUT,
  evaluateLiveFelPerturbation,
  liveFelInputForGridState,
} from '../../src/studies/xlight/xlight-model.js';

const close = (actual: number, expected: number, relTol = 1e-10): void => {
  const tol = relTol * Math.max(1, Math.abs(expected));
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tol, `${actual} ≠ ${expected}`);
};

test('live FEL undulator resonance hits 13.5 nm at canonical parameters and scales with (1 + K²/2)', () => {
  const base = evaluateLiveFelPerturbation(DEFAULT_LIVE_FEL_INPUT);
  assert.ok(Math.abs(base.resonanceWavelengthNm - 13.5) < 1e-4, `λ_r = ${base.resonanceWavelengthNm}`);
  assert.ok(Math.abs(base.detuningFrom13p5Nm) < 1e-4);

  const highK = evaluateLiveFelPerturbation({ ...DEFAULT_LIVE_FEL_INPUT, undulatorK: 2.0 });
  const expectedRatio = (1 + 0.5 * 2.0 ** 2) / (1 + 0.5 * DEFAULT_LIVE_FEL_INPUT.undulatorK ** 2);
  close(highK.resonanceWavelengthNm / base.resonanceWavelengthNm, expectedRatio, 1e-12);
  assert.ok(highK.detuningFrom13p5Nm > 0);

  const beuv = evaluateLiveFelPerturbation(liveFelInputForGridState(6.7, 'Nb3Sn'));
  assert.ok(Math.abs(beuv.resonanceWavelengthNm - 6.7) < 1e-6, `BEUV λ_r = ${beuv.resonanceWavelengthNm}`);
});

test('Ming Xie 3D gain length exceeds 1D gain length and increases strictly with emittance and energy spread', () => {
  const emittances = [0.2, 0.4, 0.8, 1.2];
  const results = emittances.map((normEmittanceUm) =>
    evaluateLiveFelPerturbation({ ...DEFAULT_LIVE_FEL_INPUT, normEmittanceUm }),
  );
  for (const r of results) {
    assert.ok(r.mingXieLambda > 0);
    assert.ok(r.gainLength3dM > r.gainLength1dM);
    close(r.saturationLengthM, 20 * r.gainLength3dM, 1e-12);
    assert.ok(r.saturationPeakPowerGW > 0 && r.saturationPeakPowerGW < r.beamPeakPowerGW);
  }
  for (let i = 1; i < results.length; i++) {
    assert.ok(
      results[i].gainLength3dM > results[i - 1].gainLength3dM,
      `L_G3D must increase with emittance: ${results[i].gainLength3dM} <= ${results[i - 1].gainLength3dM}`,
    );
    assert.ok(
      results[i].saturationPeakPowerGW < results[i - 1].saturationPeakPowerGW,
      'Saturation peak power should decrease as 3D degradation worsens',
    );
  }

  const hotSpread = evaluateLiveFelPerturbation({ ...DEFAULT_LIVE_FEL_INPUT, energySpreadPct: 0.08 });
  assert.ok(hotSpread.gainLength3dM > results[1].gainLength3dM);
});

test('SRF 2 K cryogenic wall power scales strictly as 1 / Q_0 and reflects ~750 W/W 2 K Carnot penalty', () => {
  const base = evaluateLiveFelPerturbation(DEFAULT_LIVE_FEL_INPUT);
  const doubleQ = evaluateLiveFelPerturbation({ ...DEFAULT_LIVE_FEL_INPUT, srfQ0_1e10: DEFAULT_LIVE_FEL_INPUT.srfQ0_1e10 * 2 });
  const halfQ = evaluateLiveFelPerturbation({ ...DEFAULT_LIVE_FEL_INPUT, srfQ0_1e10: DEFAULT_LIVE_FEL_INPUT.srfQ0_1e10 / 2 });

  assert.ok(base.cryoCarnotWPerW > 740 && base.cryoCarnotWPerW < 760, `2 K W/W = ${base.cryoCarnotWPerW}`);
  close(doubleQ.srfCryoWallMW, base.srfCryoWallMW / 2, 1e-12);
  close(halfQ.srfCryoWallMW, base.srfCryoWallMW * 2, 1e-12);
  close(doubleQ.srfDynamicDissW, base.srfDynamicDissW / 2, 1e-12);

  // 4.2 K bath reduces Carnot W/W penalty by > 2x vs 2.0 K
  const nb3snTemp = evaluateLiveFelPerturbation({ ...DEFAULT_LIVE_FEL_INPUT, cryoTempK: 4.2 });
  assert.ok(nb3snTemp.cryoCarnotWPerW < 0.5 * base.cryoCarnotWPerW);
  assert.ok(nb3snTemp.srfCryoWallMW < 0.5 * base.srfCryoWallMW);

  assert.throws(() => evaluateLiveFelPerturbation({ ...DEFAULT_LIVE_FEL_INPUT, srfQ0_1e10: 0 }), RangeError);
  assert.throws(() => evaluateLiveFelPerturbation({ ...DEFAULT_LIVE_FEL_INPUT, cryoTempK: 300 }), RangeError);
});

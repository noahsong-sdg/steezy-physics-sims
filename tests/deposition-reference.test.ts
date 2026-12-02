import test from 'node:test';
import assert from 'node:assert/strict';
import { depositionCell } from '../scripts/references/deposition.js';

const base = {
  energyKeV: 100,
  columnM2: 10,
  tritiumFraction: 0.5,
  intervals: 128,
  minimumEnergyKeV: 1,
  stopping: () => 2,
  crossSection: () => 0.03,
};
const close = (a: number, b: number, tolerance = 1e-9) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);

test('constant stopping and zero reaction recover the analytic trajectory and heat', () => {
  const r = depositionCell({ ...base, crossSection: () => 0 });
  close(r.exitEnergyKeV, 80);
  close(r.stoppingHeatKeV, 20);
  assert.equal(r.survivingFraction, 1);
  assert.equal(r.reactionProbability, 0);
  assert.equal(r.reactionEnergyKeV, 0);
  close(r.beamEnergyResidualKeV, 0);
});

test('constant stopping and reaction recover attenuation and reaction-weighted energy', () => {
  const r = depositionCell(base),
    lambda = 0.015,
    tau = lambda * 10,
    survival = Math.exp(-tau),
    reaction = -Math.expm1(-tau);
  close(r.survivingFraction, survival);
  close(r.reactionProbability, reaction);
  close(r.stoppingHeatKeV, (2 * reaction) / lambda);
  close(r.reactionEnergyKeV, 100 * reaction - (2 * (1 - (1 + tau) * survival)) / lambda);
  close(r.beamEnergyResidualKeV, 0);
  const q = 17600,
    alpha = 0.2 * q * reaction + 0.44 * r.reactionEnergyKeV,
    neutron = 0.8 * q * reaction + 0.56 * r.reactionEnergyKeV;
  close(100 + q * reaction, r.stoppingHeatKeV + 80 * survival + alpha + neutron);
});

test('nonconstant stopping recovers an independent analytic exponential energy path', () => {
  const r = depositionCell({ ...base, stopping: (e) => e * 0.01, crossSection: () => 0 });
  close(r.exitEnergyKeV, 100 * Math.exp(-0.1), 1e-8);
  close(r.stoppingHeatKeV, 100 * (1 - Math.exp(-0.1)), 1e-8);
});

test('reference refinement reduces the independent energy residual', () => {
  const errors = [8, 16, 32].map((intervals) =>
    Math.abs(
      depositionCell({ ...base, intervals, crossSection: (e) => 0.002 * e }).beamEnergyResidualKeV,
    ),
  );
  assert.ok(errors[2] < errors[1] && errors[1] < errors[0], String(errors));
  assert.ok(errors[2] < 1e-4);
});

test('reference rejects trajectories and coefficients outside its physical domain', () => {
  for (const changes of [
    { intervals: 3 },
    { intervals: 0 },
    { intervals: Infinity },
    { columnM2: 100 },
    { tritiumFraction: -0.1 },
    { tritiumFraction: 1.1 },
    { energyKeV: 1 },
    { stopping: () => 0 },
    { stopping: () => Infinity },
    { crossSection: () => -0.01 },
    { crossSection: () => NaN },
  ])
    assert.throws(() => depositionCell({ ...base, ...changes }), RangeError);
});

import { referenceDeposition } from '../scripts/reference-target-deposition.js';
import { simulateCoupledTarget, DEFAULT_COUPLED_TARGET } from '../src/coupled-target.js';
import { DEFAULT_FUSION_BEAM } from '../src/fusion-reactor.js';
import { E_CHARGE } from '../src/physics.js';
const source = () => {
  const beam = {
    ...DEFAULT_FUSION_BEAM,
    stoppingModel: 'geant4-bragg' as const,
    beamCurrentA: 0.01,
    beamEnergyKeV: 100,
    materialColumnM2: 1e21,
    targetColumnM2: 5e20,
    exposureS: 1e-5,
  };
  const run = simulateCoupledTarget(beam, {
    ...DEFAULT_COUPLED_TARGET,
    depthCells: 2,
    backingCells: 1,
    samples: 10,
    cooldownS: 0,
  });
  return { ...run, source: beam, schemaVersion: 'target-engineering-input-v1' };
};

test('reference retains the fixed grid and states and closes the beam plus reaction energy ledger', () => {
  const input = source(),
    before = JSON.stringify(input),
    result = referenceDeposition(input, 64);
  assert.equal(JSON.stringify(input), before);
  assert.deepEqual(result.config, input.config);
  assert.deepEqual(result.source, input.source);
  assert.deepEqual(
    result.history.map((h) => h.timeS),
    input.history.map((h) => h.timeS),
  );
  for (const [i, h] of result.history.entries()) {
    assert.equal(h.cellDepositedPowerW.length, 3);
    const reactionRate = h.cellNeutronRateS.reduce((a, b) => a + b, 0);
    const available = (input.history[i].beamOn ? 1000 : 0) + 17600 * 1000 * E_CHARGE * reactionRate;
    const accounted =
      h.cellDepositedPowerW.reduce((a, b) => a + b, 0) + h.neutronPowerW + h.escapingAlphaPowerW;
    close(available, accounted, 1e-6);
  }
  assert.ok(result.history.at(-1)!.cellDepositedPowerW.every((p) => p === 0));
});

test('reference rejects stale or incompatible forcing and invalid retained compositions', () => {
  const input = source();
  for (const change of [
    { radiation: {} },
    { schemaVersion: 'old' },
    { source: { ...input.source, stoppingModel: 'linear' as const } },
    { history: input.history.map((h) => ({ ...h, cellDepositedPowerW: [] })) },
    { history: input.history.map((h) => ({ ...h, tritiumFraction: [1, 1] })) },
    { history: input.history.map((h) => ({ ...h, timeS: 1 })) },
  ])
    assert.throws(() => referenceDeposition({ ...input, ...change }, 32), RangeError);
  assert.throws(() => referenceDeposition(input, 3), RangeError);
  const off = { ...input, history: input.history.map((h) => ({ ...h, beamOn: false })) };
  assert.throws(() => referenceDeposition(off, NaN), RangeError);
});

test('reference admits the production packing roundoff boundary without clipping reaction populations', () => {
  const input = source(),
    t = 1 + Number.EPSILON;
  const rounded = {
    ...input,
    history: input.history.map((h) => ({
      ...h,
      tritiumFraction: [t, t],
      deuteriumFraction: [0, 0],
      vacancyFraction: [0, 0],
    })),
  };
  const r = referenceDeposition(rounded, 32);
  assert.ok(r.history[0].cellNeutronRateS.every((p) => p > 0));
  assert.deepEqual(r.config, input.config);
  const pure = depositionCell({ ...base, tritiumFraction: t });
  close(pure.reactionProbability, -Math.expm1(-0.03 * t * 10));
});

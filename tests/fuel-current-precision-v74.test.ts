import test from 'node:test';
import assert from 'node:assert/strict';
import { createFuelCurrentSolver, type FuelCurrentSetup } from '../src/fuel-current.js';
const setup: FuelCurrentSetup = {
  radialEdgesM: [0, 0.03, 0.06],
  axialEdgesM: [0, 0.07, 0.14],
  sigmaPerpSM: [0.03, 0.03, 0.03, 0.03],
  sigmaParallelSM: [0.3, 0.3, 0.3, 0.3],
  magneticT: 0.2,
  innerVoltageV: [null, null],
  outerVoltageV: [4, 4],
  lowerVoltageV: [0, 0],
  upperVoltageV: [0, 0],
};
test('tighter current precision preserves default and physical work identity', () => {
  const w = [900, 700, 800, 600];
  assert.deepEqual(createFuelCurrentSolver(setup)(w), createFuelCurrentSolver(setup, 1e-11)(w));
  for (const tolerance of [1e-14, 4 * Number.EPSILON]) {
    const result = createFuelCurrentSolver(setup, tolerance)(w);
    assert.ok(Math.abs(result.energyResidualW) < 1e-14);
    assert.ok(result.maxCellCurrentResidualA < 1e-14);
  }
});
test('precision cannot relax the established acceptance or demand subroundoff solves', () => {
  for (const tolerance of [0, -1, Number.EPSILON, 1e-10, Infinity, NaN])
    assert.throws(() => createFuelCurrentSolver(setup, tolerance), RangeError);
});
test('explicit precision resolves rotating annulus open-circuit cancellation', () => {
  const nr = 16,
    ri = 0.036,
    ro = 0.12,
    length = 0.8,
    b = 0.05,
    omega = 10000;
  const beta = (1.602176634e-19 * b) / (9.1093837139e-31 * 1e10);
  const voltage = (-omega * b * (ro * ro - ri * ri)) / 2;
  const annulus: FuelCurrentSetup = {
    radialEdgesM: Array.from({ length: nr + 1 }, (_, i) => ri + ((ro - ri) * i) / nr),
    axialEdgesM: [0, length / 2, length],
    sigmaPerpSM: Array(nr * 2).fill(10 / (1 + beta * beta)),
    sigmaParallelSM: Array(nr * 2).fill(10),
    magneticT: b,
    innerVoltageV: [voltage, voltage],
    outerVoltageV: [0, 0],
    lowerVoltageV: Array(nr).fill(null),
    upperVoltageV: Array(nr).fill(null),
  };
  const result = createFuelCurrentSolver(annulus, 2e-13)(Array(nr * 2).fill(omega));
  assert.ok(Math.abs(result.boundaryCurrentsA[1] + result.boundaryCurrentsA[3]) < 1e-10);
  assert.ok(Math.abs(result.electrodePowerW) < 1e-9);
  assert.ok(Math.abs(result.mechanicalW) < 1e-9);
  assert.ok(result.jouleW < 1e-9);
});

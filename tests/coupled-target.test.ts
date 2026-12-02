import test from 'node:test';
import assert from 'node:assert/strict';
import {
  simulateCoupledTarget,
  DEFAULT_COUPLED_TARGET,
  type CoupledTargetConfig,
} from '../src/coupled-target.js';
import { DEFAULT_FUSION_BEAM } from '../src/fusion-reactor.js';

const beam = {
  ...DEFAULT_FUSION_BEAM,
  stoppingModel: 'geant4-bragg' as const,
  materialColumnM2: 1e22,
  exposureS: 1,
};
const config = (overrides: Partial<CoupledTargetConfig> = {}): CoupledTargetConfig => ({
  ...DEFAULT_COUPLED_TARGET,
  depthCells: 4,
  samples: 10,
  cooldownS: 0,
  maxStepS: 0.1,
  ...overrides,
});
const close = (actual: number, expected: number, scale = 1, tol = 1e-9) =>
  assert.ok(
    Math.abs(actual - expected) <= tol * Math.max(scale, Math.abs(expected)),
    `${actual} != ${expected}`,
  );

test('backing cell positions follow the graded thermal volumes and preserve the heat ledger', () => {
  for (const backingCells of [1, 4, 16]) {
    const c = config({ backingCells });
    const r = simulateCoupledTarget(beam, c);
    const positions = r.final.thermalDepthM.slice(c.depthCells);
    positions.forEach((x, i) =>
      close(
        x,
        c.filmThicknessM + (c.backingThicknessM * (i * i + (i + 1) ** 2)) / (2 * backingCells ** 2),
      ),
    );
    const widths = [
      ...Array(c.depthCells).fill(c.filmThicknessM / c.depthCells),
      ...Array.from(
        { length: backingCells },
        (_, i) => (c.backingThicknessM * (2 * i + 1)) / backingCells ** 2,
      ),
    ];
    const stored = r.final.temperatureK.reduce(
      (s, t, i) =>
        s +
        (t - c.initialK) *
          widths[i] *
          (i < c.depthCells ? c.filmHeatCapacityJm3K : c.backingHeatCapacityJm3K) *
          beam.beamAreaM2,
      0,
    );
    close(r.final.energy.storedChangeJ, stored);
    close(r.final.energy.depositedJ, stored + r.final.energy.coolantJ, 1, 1e-8);
  }
});

test('coupled material path rejects legacy stopping and invalid physical boundaries', () => {
  assert.throws(() => simulateCoupledTarget(DEFAULT_FUSION_BEAM, config()), /explicit material/);
  assert.throws(
    () => simulateCoupledTarget({ ...beam, targetColumnM2: 1e23 }, config()),
    RangeError,
  );
  for (const c of [
    config({ depthCells: 1 }),
    config({ pulseDuty: 1.1 }),
    config({ diffusivityM2S: -1 }),
    config({ implantationWeights: [1, 1] }),
    config({ relativeTolerance: 0 }),
  ])
    assert.throws(() => simulateCoupledTarget(beam, c), RangeError);
});

test('closed zero-beam target preserves populations and temperatures', () => {
  const r = simulateCoupledTarget({ ...beam, beamCurrentA: 0, targetColumnM2: 3e21 }, config());
  for (const s of r.history) {
    assert.ok(s.temperatureK.every((t) => t === DEFAULT_COUPLED_TARGET.initialK));
    assert.ok(s.tritiumFraction.every((t) => t === 0.3));
    assert.ok(s.deuteriumFraction.every((t) => t === 0.7));
    assert.equal(s.cumulativeNeutrons, 0);
    assert.equal(s.incidentD, 0);
    assert.equal(s.beamOn, false);
    assert.equal(s.beamOnS, 0);
  }
});

test('thermal error control is independent of the temperature origin', () => {
  const run = (offset: number) =>
    simulateCoupledTarget(
      { ...beam, beamCurrentA: 0 },
      config({ initialK: 300 + offset, coolantK: 290 + offset, relativeTolerance: 1e-7 }),
    );
  const a = run(0),
    b = run(500);
  assert.ok(Math.abs(a.solver.acceptedSteps - b.solver.acceptedSteps) <= 1);
  a.history.forEach((s, i) =>
    s.temperatureK.forEach((t, k) => close(t, b.history[i].temperatureK[k] - 500, 1, 1e-8)),
  );
});

test('many small fusion steps preserve the raw site ledger without a population projection', () => {
  const r = simulateCoupledTarget(
    { ...beam, materialColumnM2: 1e21, targetColumnM2: 1e21 },
    config({
      depthCells: 2,
      backingCells: 1,
      maxStepS: 1e-4,
      filmHeatCapacityJm3K: 1e20,
      backingHeatCapacityJm3K: 1e20,
    }),
  );
  assert.ok(r.solver.acceptedSteps >= 10000);
  assert.ok(r.solver.maxPackingRoundoff < 4 * Number.EPSILON);
  const inventory = 1e21 * beam.beamAreaM2;
  const vacancies = r.final.vacancyFraction.reduce((a, b) => a + b, 0) / 2;
  close(vacancies, r.final.cumulativeNeutrons / inventory, 1, 1e-20);
  assert.ok(Math.abs(r.final.atomResiduals.tritium / inventory) < 4 * Number.EPSILON);
});

test('thermal observation records accepted half steps without changing the solver state', () => {
  const source = { ...beam, exposureS: 0.001 },
    c = config(),
    times: number[] = [];
  const expected = simulateCoupledTarget(source, c);
  const result = simulateCoupledTarget(source, c, (time, temperature) => {
    times.push(time);
    (temperature as number[]).fill(1);
  });
  assert.deepEqual(result, expected);
  assert.equal(times.length, 1 + 2 * result.solver.acceptedSteps);
  assert.equal(times.at(-1), source.exposureS);
  assert.ok(times.slice(1).every((t, i) => t > times[i]));
});

test('attempt budgets preserve old configurations and reject invalid or exhausted limits', () => {
  const source = { ...beam, exposureS: 0.001 },
    legacy = config();
  assert.equal(legacy.maxAdaptiveAttempts, undefined);
  const expected = simulateCoupledTarget(source, legacy);
  assert.deepEqual(
    simulateCoupledTarget(source, { ...legacy, maxAdaptiveAttempts: 50000 }).history,
    expected.history,
  );
  assert.throws(
    () => simulateCoupledTarget(source, { ...legacy, maxAdaptiveAttempts: 1 }),
    /1 adaptive-attempt budget/,
  );
  for (const value of [null, 0, -1, 1.5, Infinity, 1000001])
    assert.throws(
      () =>
        simulateCoupledTarget(source, {
          ...legacy,
          maxAdaptiveAttempts: value,
        } as CoupledTargetConfig),
      /attempt budget/,
    );
});

test('beam-off release converges to independent exponential without artificial heat coupling', () => {
  const c = config({
    releaseAttemptRateS: 0.7,
    releaseActivationEV: 0,
    relativeTolerance: 1e-7,
    absoluteTolerance: 1e-10,
  });
  const r = simulateCoupledTarget({ ...beam, beamCurrentA: 0, targetColumnM2: 3e21 }, c);
  close(r.final.tritiumFraction[0], 0.3 * Math.exp(-0.7), 1, 5e-5);
  close(r.final.deuteriumFraction[0], 0.7 * Math.exp(-0.7), 1, 5e-5);
  close(r.final.releasedT + 1e22 * 0.01 * r.final.tritiumFraction[0], 3e19, 3e19);
});

test('one shared state closes isotope, projectile, nuclear and thermal ledgers', () => {
  const r = simulateCoupledTarget(
    { ...beam, beamCurrentA: 0.1, beamAreaM2: 0.001, targetColumnM2: 6e21 },
    config({
      replacementProbability: 0.6,
      releaseAttemptRateS: 0.02,
      renewalRateS: 0.01,
      diffusivityM2S: 1e-13,
    }),
  );
  for (const s of r.history) {
    assert.ok(
      [...s.tritiumFraction, ...s.deuteriumFraction, ...s.vacancyFraction].every((x) => x >= 0),
    );
    for (const residual of Object.values(s.atomResiduals))
      close(residual, 0, Math.max(s.incidentD, 1e19));
    close(s.energy.beamResidualJ, 0, Math.max(1, s.energy.incidentBeamJ + s.energy.nuclearJ));
    close(s.energy.thermalResidualJ, 0, Math.max(1, s.energy.depositedJ));
  }
  assert.ok(r.solver.maxErrorRatio <= 1);
});

test('pulse edges and shutoff preserve exact independently counted beam-on time', () => {
  const c = config({ pulsePeriodS: 0.3, pulseDuty: 0.4, cooldownS: 0.5 });
  const r = simulateCoupledTarget({ ...beam, exposureS: 1 }, c);
  const expected = 0.12 + 0.12 + 0.12 + 0.1;
  close(r.final.beamOnS, expected, 1, 1e-12);
  for (const s of r.history.filter((s) => s.timeS >= 1)) {
    assert.equal(s.beamOn, false);
    assert.equal(s.neutronRateS, 0);
  }
  const off = r.history.find((s) => s.timeS === 1)!;
  assert.equal(r.final.cumulativeNeutrons, off.cumulativeNeutrons);
});

test('fuel-free material still deposits incident beam heat without false neutrons', () => {
  const r = simulateCoupledTarget({ ...beam, targetColumnM2: 0 }, config());
  assert.equal(r.final.cumulativeNeutrons, 0);
  assert.ok(r.final.energy.depositedJ > 0);
  close(r.final.energy.depositedJ, r.final.energy.incidentBeamJ, r.final.energy.incidentBeamJ);
});

test('replacement changes evolving source and cell heat instead of retaining initial outputs', () => {
  const source = { ...beam, beamCurrentA: 0.1, beamAreaM2: 1e-4 };
  const c = config({ replacementProbability: 0.8, relativeTolerance: 5e-4 });
  const r = simulateCoupledTarget(source, c),
    early = r.history[0],
    late = r.history.at(-2)!;
  assert.ok(late.neutronRateS < early.neutronRateS * 0.8);
  assert.ok(late.tritiumFraction[0] < early.tritiumFraction[0]);
  assert.notEqual(late.assemblyHeatW, early.assemblyHeatW);
});

test('temperature feedback acts through explicitly supplied Arrhenius release coefficients', () => {
  const c = config({ releaseAttemptRateS: 10, releaseActivationEV: 0.1, backHeatTransferWM2K: 0 });
  const cold = simulateCoupledTarget({ ...beam, beamCurrentA: 0 }, c);
  const hot = simulateCoupledTarget(
    { ...beam, beamCurrentA: 0 },
    { ...c, initialK: 600, coolantK: 600 },
  );
  assert.ok(hot.final.tritiumFraction[0] < cold.final.tritiumFraction[0]);
  const noRelease = simulateCoupledTarget(
    { ...beam, beamCurrentA: 0 },
    { ...c, releaseAttemptRateS: 0, initialK: 600, coolantK: 600 },
  );
  assert.equal(noRelease.final.tritiumFraction[0], 1);
});

test('runtime null coefficients are rejected instead of coerced to zero', () => {
  const c = { ...config(), releaseAttemptRateS: null } as unknown as CoupledTargetConfig;
  assert.throws(() => simulateCoupledTarget(beam, c), RangeError);
});

test('large implicit diffusion preserves a uniform closed target without cancellation drift', () => {
  const c = config({ diffusivityM2S: 1e-3, maxStepS: 0.2 });
  const r = simulateCoupledTarget({ ...beam, beamCurrentA: 0, targetColumnM2: 3e21 }, c);
  for (const s of r.history) {
    for (const f of s.tritiumFraction) close(f, 0.3, 1, 1e-10);
    for (const f of s.deuteriumFraction) close(f, 0.7, 1, 1e-10);
    close(s.atomResiduals.tritium, 0, 1e20, 1e-10);
  }
});

test('a weak beam and large implicit diffusion retain valid material fractions', () => {
  const r = simulateCoupledTarget(
    { ...beam, beamCurrentA: 1e-8, targetColumnM2: 3e21 },
    config({ diffusivityM2S: 1e-3 }),
  );
  assert.ok(r.final.cumulativeNeutrons > 0);
  for (const s of r.history) close(s.atomResiduals.sites, 0, 1e20, 1e-10);
});

test('boundary release acts on the specified physical face with cell-width scaling', () => {
  const c = config({
    surfaceReleaseVelocityMS: 1e-7,
    relativeTolerance: 1e-7,
    absoluteTolerance: 1e-10,
  });
  const r = simulateCoupledTarget({ ...beam, beamCurrentA: 0 }, c);
  close(r.final.tritiumFraction[0], Math.exp(-1e-7 / (c.filmThicknessM / c.depthCells)), 1, 5e-5);
  for (const t of r.final.tritiumFraction.slice(1)) assert.equal(t, 1);
  close(
    r.final.releasedT + (r.final.tritiumFraction.reduce((a, b) => a + b, 0) / c.depthCells) * 1e20,
    1e20,
    1e20,
  );
  assert.equal(r.final.temperatureK.length, c.depthCells + c.backingCells);
});

test('renewal can create a resolved reaction channel from an initially fuel-free matrix', () => {
  const r = simulateCoupledTarget(
    { ...beam, targetColumnM2: 0 },
    config({ renewalRateS: 0.5, renewalTritiumFraction: 1 }),
  );
  assert.equal(r.initial.neutronRateS, 0);
  assert.ok(r.final.cumulativeNeutrons > 0);
  assert.ok(r.final.addedT > 0);
  close(r.final.atomResiduals.tritium, 0, 1e20);
});

test('renewal from zero T retains a valid atomic composition at a nearly full lattice', () => {
  const source = { ...beam, materialColumnM2: 1e20, targetColumnM2: 0, exposureS: 0.01 };
  const r = simulateCoupledTarget(
    source,
    config({ depthCells: 2, maxStepS: 0.001, renewalRateS: 0.2 }),
  );
  assert.ok(r.final.cumulativeNeutrons > 0);
  close(r.final.atomResiduals.sites, 0, 1e18, 1e-10);
});

test('derived inventory outputs reject overflow despite finite primitive inputs', () => {
  assert.throws(
    () =>
      simulateCoupledTarget(
        { ...beam, beamCurrentA: 0, targetColumnM2: 0, beamAreaM2: 1e285 },
        config({ depthCells: 2, renewalRateS: 1000 }),
      ),
    /output exceeds the finite numeric domain/,
  );
});

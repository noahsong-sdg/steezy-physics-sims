import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_COUPLED_TARGET, simulateCoupledTarget } from '../src/coupled-target.js';
import { DEFAULT_FUSION_BEAM } from '../src/fusion-reactor.js';
import { targetMotionState } from '../src/reactor-motion.js';
import { renderedRun } from '../src/rendered-run.js';

test('motion and new animation exports retain graded backing depths and physical flux', () => {
  const source = {
    ...DEFAULT_FUSION_BEAM,
    stoppingModel: 'geant4-bragg' as const,
    materialColumnM2: 1e21,
    targetColumnM2: 1e21,
    beamCurrentA: 0,
    exposureS: 0.01,
  };
  const result = simulateCoupledTarget(source, {
    ...DEFAULT_COUPLED_TARGET,
    backingCells: 64,
    samples: 10,
    cooldownS: 0,
  });
  const c = result.config,
    n = c.depthCells,
    k = c.backingConductivityWMK;
  const edges = [
    ...Array.from({ length: n + 1 }, (_, i) => (c.filmThicknessM * i) / n),
    ...Array.from(
      { length: 64 },
      (_, i) => c.filmThicknessM + c.backingThicknessM * ((i + 1) / 64) ** 2,
    ),
  ];
  const q = 1000,
    temperatures = edges
      .slice(1)
      .map((end, i) => 400 - (q * (end + edges[i])) / 2 / (i < n ? c.filmConductivityWMK : k));
  // Only backing faces are checked against this piecewise-linear field.
  const state = { ...result.initial, temperatureK: temperatures };
  const motion = targetMotionState({ source, result, state });
  assert.deepEqual(motion.heatGeometry!.faceDepthM, edges);
  for (let i = n + 1; i < n + 64; i++) assert.ok(Math.abs(motion.heatFacesWM2[i] - q) < 1e-4);
  const exported = renderedRun(source, {
    ...result,
    history: result.history.map((s) => ({ ...s, temperatureK: temperatures })),
  });
  assert.equal(exported.schemaVersion, 'rendered-beam-run-v2');
  assert.deepEqual(exported.frames[0].heatGeometry!.faceDepthM, edges);
});

test('coupled fusion sites use the selected reaction rates and disappear after shutdown', () => {
  const source = {
    ...DEFAULT_FUSION_BEAM,
    stoppingModel: 'geant4-bragg' as const,
    materialColumnM2: 1e21,
    targetColumnM2: 1e21,
    exposureS: 0.01,
  };
  const result = simulateCoupledTarget(source, {
    ...DEFAULT_COUPLED_TARGET,
    cooldownS: 0.01,
    samples: 10,
  });
  const motion = targetMotionState({ source, result, state: result.initial });
  assert.equal(motion.reactionDepthCDF!.length, result.config.depthCells + 1);
  for (let i = 1; i < motion.reactionDepthCDF!.length; i++) {
    const expected =
      result.initial.cellNeutronRateS.slice(0, i).reduce((sum, x) => sum + x, 0) /
      result.initial.neutronRateS;
    assert.equal(motion.reactionDepthCDF![i].cumulativeFraction, expected);
  }
  assert.equal(targetMotionState({ source, result, state: result.final }).reactionDepthCDF, null);
});

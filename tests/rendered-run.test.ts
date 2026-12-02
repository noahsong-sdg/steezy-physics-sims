import test from 'node:test';
import assert from 'node:assert/strict';
import { renderedRun } from '../src/rendered-run.js';
import { DEFAULT_COUPLED_TARGET, simulateCoupledTarget } from '../src/coupled-target.js';
import { DEFAULT_FUSION_BEAM } from '../src/fusion-reactor.js';

test('offline frames retain exact calculated states, shutdown and continuing cooldown', () => {
  const source = {
    ...DEFAULT_FUSION_BEAM,
    stoppingModel: 'geant4-bragg' as const,
    materialColumnM2: 1e22,
    exposureS: 0.1,
  };
  const result = simulateCoupledTarget(source, {
    ...DEFAULT_COUPLED_TARGET,
    cooldownS: 0.1,
    samples: 20,
  });
  const before = JSON.stringify(result),
    run = renderedRun(source, result, 21, 12);
  assert.equal(JSON.stringify(result), before);
  assert.equal(run.frames[0]!.timeS, 0);
  assert.equal(run.frames.at(-1)!.timeS, 0.2);
  for (const frame of run.frames) {
    const state = result.history[frame.sampleIndex]!;
    assert.deepEqual(frame.temperatureK, state.temperatureK);
    assert.equal(frame.neutronRateS, state.neutronRateS);
    assert.equal(frame.timeS, state.timeS);
    assert.ok(frame.beamMarkers <= 96 && frame.neutronMarkers <= 64);
    if (frame.timeS >= 0.1) {
      assert.equal(frame.beamMarkers, 0);
      assert.equal(frame.neutronMarkers, 0);
    }
  }
  assert.ok(run.frames.at(-1)!.temperatureK.some((t) => t > result.config.coolantK));
  assert.ok(run.frames.at(-1)!.heatFacesWM2.at(-1)! > 0, 'cooling persists after the source stops');
  assert.throws(() => renderedRun(source, { ...result, history: [...result.history].reverse() }));
  assert.throws(() => renderedRun(source, result, 1));
});

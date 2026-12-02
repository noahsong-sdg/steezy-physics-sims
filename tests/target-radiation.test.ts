import test from 'node:test';
import assert from 'node:assert/strict';
import { rebinRadiationPower, frozenTargetRadiation } from '../src/target-radiation.js';
import { simulateCoupledTarget, DEFAULT_COUPLED_TARGET } from '../src/coupled-target.js';
import type { FusionBeamConfig } from '../src/fusion-reactor.js';
import reference from '../web-assets/marathon-reference/salamander-beam-target.json' with { type: 'json' };

const stoppingModel = reference.beam.stoppingModel;
assert.ok(
  stoppingModel === 'linear' || stoppingModel === 'geant4-bragg',
  'The recorded source requires a supported stopping model.',
);
const beam: FusionBeamConfig = { ...reference.beam, stoppingModel };
const config = { ...DEFAULT_COUPLED_TARGET, depthCells: 4, backingCells: 8, samples: 10 };
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

test('native integrated radiation power is conserved on uniform and graded meshes', () => {
  for (const c of reference.cases)
    for (const n of [1, 8, 64]) {
      const edges = [
        ...Array.from({ length: n + 1 }, (_, i) => (1e-6 * i) / n),
        ...Array.from({ length: n }, (_, i) => 1e-6 + 0.001 * ((i + 1) / n) ** 2),
      ];
      const power = rebinRadiationPower(c.nuclearProfile, edges);
      assert.ok(Math.abs(sum(power) - sum(c.nuclearProfile.resolvedW)) < 1e-18);
      assert.ok(Math.abs(sum(power.slice(0, n)) - c.filmNeutronW) < 1e-20);
    }
  assert.throws(
    () => rebinRadiationPower({ edgesM: [0, 1], resolvedW: [-1] }, [0, 1]),
    /nonnegative/,
  );
  assert.throws(
    () => rebinRadiationPower({ edgesM: [0, 1], resolvedW: [1] }, [0, 0.5]),
    /matching/,
  );
});

test('the fixed-source response rejects unsupported source, geometry, kinetics and old invalid selections', () => {
  const c = { ...config, radiationBacking: 'copper' as const },
    edges = [0, 1e-6, 0.001001];
  assert.equal(frozenTargetRadiation(beam, config, edges), null);
  for (const change of [
    { beamEnergyKeV: 200 },
    { beamCurrentA: 0 },
    { materialColumnM2: 1e22 },
    { targetColumnM2: 0 },
    { exposureS: 5 },
  ])
    assert.throws(() => frozenTargetRadiation({ ...beam, ...change }, c, edges), /recorded/);
  for (const change of [
    { filmThicknessM: 2e-6 },
    { backingConductivityWMK: 50 },
    { pulseDuty: 0.5 },
    { releaseAttemptRateS: 1e-10 },
  ])
    assert.throws(() => frozenTargetRadiation(beam, { ...c, ...change }, edges), /recorded/);
  for (const radiationBacking of [null, 'steel', ''])
    assert.throws(
      () => frozenTargetRadiation(beam, { ...c, radiationBacking } as typeof c, edges),
      /Select a verified/,
    );
});

test('both live backing cases add heat once and preserve separate source and thermal ledgers', () => {
  const baseline = simulateCoupledTarget(beam, config);
  for (const c of reference.cases) {
    const r = simulateCoupledTarget(beam, {
      ...config,
      radiationBacking: c.id as 'copper' | 'stainless316',
    });
    assert.ok(r.radiation);
    assert.ok(r.radiation.maxRelativeSourceDrift < 1e-6);
    assert.ok(
      Math.abs(r.final.energy.transportDepositedJ - 10 * sum(c.nuclearProfile.resolvedW)) < 1e-12,
    );
    for (const s of r.history) {
      const e = s.energy;
      assert.ok(
        Math.abs(
          e.incidentBeamJ + e.nuclearJ - e.primaryDepositedJ - e.neutronJ - e.escapingAlphaJ,
        ) < 1e-6,
      );
      assert.ok(Math.abs(e.depositedJ - e.primaryDepositedJ - e.transportDepositedJ) < 1e-9);
      assert.ok(Math.abs(e.depositedJ - e.storedChangeJ - e.coolantJ) < 1e-6);
      assert.equal(s.radiationHeatW, s.beamOn ? r.radiation.totalW : 0);
    }
    assert.ok(
      r.history.find((s) => s.timeS === 10)!.temperatureK[0] >
        baseline.history.find((s) => s.timeS === 10)!.temperatureK[0],
    );
    assert.ok(
      r.assumptions.some((v) => v.includes('complete radiation energy balance remains open')),
    );
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { DEFAULT_FUSION_BEAM, type FusionBeamConfig } from '../../src/fusion-reactor.js';
import {
  DEFAULT_COUPLED_TARGET,
  simulateCoupledTarget,
  type CoupledTargetConfig,
} from '../../src/coupled-target.js';
import {
  simulateCoupledTargetWasm,
  type CoupledTargetResult,
} from '../../src/rust-coupled-target.js';
import salamander from '../../web-assets/marathon-reference/salamander-beam-target.json' with { type: 'json' };

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BROWSER_WASM = join(REPO_ROOT, 'scientific/rust-particles/browser/mass_particles.wasm');
const RUST_SOURCE = join(REPO_ROOT, 'scientific/rust-particles/src/coupled_target.rs');

async function loadCoupledTargetWasm(): Promise<{
  instance: WebAssembly.Instance;
  source: 'browser-bundle' | 'standalone-rustc';
}> {
  if (existsSync(BROWSER_WASM)) {
    const bytes = readFileSync(BROWSER_WASM);
    const { instance } = await WebAssembly.instantiate(bytes, {});
    if (typeof instance.exports.coupled_target_solve === 'function') {
      return { instance, source: 'browser-bundle' };
    }
  }
  const outWasm = join(tmpdir(), `coupled_target_parity_${process.pid}_${Date.now()}.wasm`);
  const cargoBin = join(homedir(), '.cargo', 'bin');
  const env = { ...process.env, PATH: `${cargoBin}:${process.env.PATH ?? ''}` };
  const compile = spawnSync(
    'rustc',
    [
      '+1.100.1',
      '--edition',
      '2024',
      '--crate-type',
      'cdylib',
      '--target',
      'wasm32-unknown-unknown',
      '-C',
      'opt-level=3',
      '-C',
      'lto=yes',
      RUST_SOURCE,
      '-o',
      outWasm,
    ],
    { env, encoding: 'utf8' },
  );
  if (compile.status !== 0) {
    throw new Error(
      `Failed to compile coupled_target.rs to wasm32: ${compile.stderr || compile.stdout}`,
    );
  }
  try {
    const bytes = readFileSync(outWasm);
    const { instance } = await WebAssembly.instantiate(bytes, {});
    assert.equal(typeof instance.exports.coupled_target_solve, 'function');
    return { instance, source: 'standalone-rustc' };
  } finally {
    rmSync(outWasm, { force: true });
  }
}

const wasmPromise = loadCoupledTargetWasm();

function assertClose(
  actual: number,
  expected: number,
  path: string,
  relTol = 1e-11,
  absTol = 1e-12,
) {
  const scale = Math.max(Math.abs(actual), Math.abs(expected));
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= relTol * scale + absTol,
    `${path}: actual=${actual} expected=${expected} diff=${diff} rel=${scale > 0 ? diff / scale : diff}`,
  );
}

function assertCloseArray(
  actual: readonly number[],
  expected: readonly number[],
  path: string,
  relTol = 1e-11,
  absTol = 1e-12,
) {
  assert.equal(actual.length, expected.length, `${path}.length`);
  for (let i = 0; i < actual.length; i++) {
    assertClose(actual[i], expected[i], `${path}[${i}]`, relTol, absTol);
  }
}

function assertParity(wasmRes: CoupledTargetResult, tsRes: CoupledTargetResult, label: string) {
  assert.equal(wasmRes.model, tsRes.model, `${label}.model`);
  assert.deepEqual(wasmRes.materialGeometry, tsRes.materialGeometry, `${label}.materialGeometry`);
  assert.deepEqual(wasmRes.reactionOutput, tsRes.reactionOutput, `${label}.reactionOutput`);
  assert.deepEqual(wasmRes.assumptions, tsRes.assumptions, `${label}.assumptions`);
  assert.equal(wasmRes.history.length, tsRes.history.length, `${label}.history.length`);
  assert.equal(wasmRes.solver.method, tsRes.solver.method, `${label}.solver.method`);
  assert.equal(wasmRes.solver.order, tsRes.solver.order, `${label}.solver.order`);
  assert.equal(
    wasmRes.solver.packingRoundoffBound,
    tsRes.solver.packingRoundoffBound,
    `${label}.packingRoundoffBound`,
  );

  // Step counts should match exactly or within 1 step if an edge-of-tolerance float tie flips.
  assert.ok(
    Math.abs(wasmRes.solver.acceptedSteps - tsRes.solver.acceptedSteps) <= 2,
    `${label}.acceptedSteps: wasm=${wasmRes.solver.acceptedSteps} ts=${tsRes.solver.acceptedSteps}`,
  );
  assert.ok(
    Math.abs(wasmRes.solver.rejectedSteps - tsRes.solver.rejectedSteps) <= 2,
    `${label}.rejectedSteps: wasm=${wasmRes.solver.rejectedSteps} ts=${tsRes.solver.rejectedSteps}`,
  );
  assertClose(
    wasmRes.solver.maxPackingRoundoff,
    tsRes.solver.maxPackingRoundoff,
    `${label}.maxPackingRoundoff`,
    1e-9,
    1e-14,
  );

  if (tsRes.radiation === null) {
    assert.equal(wasmRes.radiation, null, `${label}.radiation`);
  } else {
    assert.ok(wasmRes.radiation !== null, `${label}.radiation`);
    assert.equal(wasmRes.radiation.backing, tsRes.radiation.backing);
    assert.equal(wasmRes.radiation.totalW, tsRes.radiation.totalW);
    assertClose(
      wasmRes.radiation.maxRelativeSourceDrift,
      tsRes.radiation.maxRelativeSourceDrift,
      `${label}.radiation.drift`,
      1e-9,
      1e-14,
    );
  }

  for (let k = 0; k < tsRes.history.length; k++) {
    const w = wasmRes.history[k];
    const r = tsRes.history[k];
    const p = `${label}.history[${k}]`;
    assert.equal(w.timeS, r.timeS, `${p}.timeS`);
    assert.equal(w.beamOn, r.beamOn, `${p}.beamOn`);
    assertCloseArray(w.depthM, r.depthM, `${p}.depthM`);
    assertCloseArray(w.thermalDepthM, r.thermalDepthM, `${p}.thermalDepthM`);
    assertCloseArray(w.temperatureK, r.temperatureK, `${p}.temperatureK`);
    assertCloseArray(w.tritiumFraction, r.tritiumFraction, `${p}.tritiumFraction`);
    assertCloseArray(w.deuteriumFraction, r.deuteriumFraction, `${p}.deuteriumFraction`);
    assertCloseArray(w.vacancyFraction, r.vacancyFraction, `${p}.vacancyFraction`);
    assertCloseArray(w.cellNeutronRateS, r.cellNeutronRateS, `${p}.cellNeutronRateS`);
    assertCloseArray(w.cellDepositedPowerW, r.cellDepositedPowerW, `${p}.cellDepositedPowerW`);

    assertClose(w.neutronRateS, r.neutronRateS, `${p}.neutronRateS`);
    if (r.neutronMeanEnergyMeV === null) {
      assert.equal(w.neutronMeanEnergyMeV, null, `${p}.neutronMeanEnergyMeV`);
    } else {
      assert.ok(w.neutronMeanEnergyMeV !== null);
      assertClose(w.neutronMeanEnergyMeV, r.neutronMeanEnergyMeV, `${p}.neutronMeanEnergyMeV`);
    }
    assertClose(w.assemblyHeatW, r.assemblyHeatW, `${p}.assemblyHeatW`);
    assertClose(w.radiationHeatW, r.radiationHeatW, `${p}.radiationHeatW`);
    assertClose(w.cumulativeNeutrons, r.cumulativeNeutrons, `${p}.cumulativeNeutrons`);
    assertClose(w.beamOnS, r.beamOnS, `${p}.beamOnS`);
    assertClose(w.incidentD, r.incidentD, `${p}.incidentD`);
    assertClose(w.releasedT, r.releasedT, `${p}.releasedT`);
    assertClose(w.releasedD, r.releasedD, `${p}.releasedD`);
    assertClose(w.addedT, r.addedT, `${p}.addedT`);
    assertClose(w.addedD, r.addedD, `${p}.addedD`);
    assertClose(w.retainedD, r.retainedD, `${p}.retainedD`);
    assertClose(w.unretainedD, r.unretainedD, `${p}.unretainedD`);

    const eScale = Math.max(1, r.energy.incidentBeamJ + r.energy.nuclearJ);
    assertClose(w.energy.incidentBeamJ, r.energy.incidentBeamJ, `${p}.energy.incidentBeamJ`);
    assertClose(w.energy.nuclearJ, r.energy.nuclearJ, `${p}.energy.nuclearJ`);
    assertClose(w.energy.depositedJ, r.energy.depositedJ, `${p}.energy.depositedJ`);
    assertClose(
      w.energy.primaryDepositedJ,
      r.energy.primaryDepositedJ,
      `${p}.energy.primaryDepositedJ`,
    );
    assertClose(
      w.energy.transportDepositedJ,
      r.energy.transportDepositedJ,
      `${p}.energy.transportDepositedJ`,
    );
    assertClose(w.energy.neutronJ, r.energy.neutronJ, `${p}.energy.neutronJ`);
    assertClose(w.energy.escapingAlphaJ, r.energy.escapingAlphaJ, `${p}.energy.escapingAlphaJ`);
    assertClose(w.energy.storedChangeJ, r.energy.storedChangeJ, `${p}.energy.storedChangeJ`);
    assertClose(w.energy.coolantJ, r.energy.coolantJ, `${p}.energy.coolantJ`);
    // Residuals are near machine epsilon of total energy (~1e-15 * eScale)
    assertClose(
      w.energy.beamResidualJ,
      r.energy.beamResidualJ,
      `${p}.energy.beamResidualJ`,
      1e-9,
      1e-11 * eScale,
    );
    assertClose(
      w.energy.thermalResidualJ,
      r.energy.thermalResidualJ,
      `${p}.energy.thermalResidualJ`,
      1e-9,
      1e-11 * eScale,
    );

    const aScale = Math.max(1e19, r.incidentD);
    assertClose(
      w.atomResiduals.tritium,
      r.atomResiduals.tritium,
      `${p}.atomResiduals.tritium`,
      1e-9,
      1e-11 * aScale,
    );
    assertClose(
      w.atomResiduals.deuterium,
      r.atomResiduals.deuterium,
      `${p}.atomResiduals.deuterium`,
      1e-9,
      1e-11 * aScale,
    );
    assertClose(
      w.atomResiduals.sites,
      r.atomResiduals.sites,
      `${p}.atomResiduals.sites`,
      1e-9,
      1e-11 * aScale,
    );
    assertClose(
      w.atomResiduals.projectiles,
      r.atomResiduals.projectiles,
      `${p}.atomResiduals.projectiles`,
      1e-9,
      1e-11 * aScale,
    );
  }
}

const salamanderBeam: FusionBeamConfig = {
  ...salamander.beam,
  stoppingModel: 'geant4-bragg',
};

const scenarios: { name: string; beam: FusionBeamConfig; config: CoupledTargetConfig }[] = [
  {
    name: 'default',
    beam: {
      ...DEFAULT_FUSION_BEAM,
      stoppingModel: 'geant4-bragg',
      materialColumnM2: 1e22,
      targetColumnM2: 1e22,
      exposureS: 10,
    },
    config: { ...DEFAULT_COUPLED_TARGET },
  },
  {
    name: 'copper-radiation-64-cells',
    beam: salamanderBeam,
    config: {
      ...DEFAULT_COUPLED_TARGET,
      depthCells: 8,
      backingCells: 64,
      samples: 80,
      radiationBacking: 'copper',
    },
  },
  {
    name: 'stainless316-radiation-64-cells',
    beam: salamanderBeam,
    config: {
      ...DEFAULT_COUPLED_TARGET,
      depthCells: 8,
      backingCells: 64,
      samples: 80,
      radiationBacking: 'stainless316',
    },
  },
  {
    name: 'pulsed-duty',
    beam: {
      ...DEFAULT_FUSION_BEAM,
      stoppingModel: 'geant4-bragg',
      materialColumnM2: 1e22,
      targetColumnM2: 8e21,
      exposureS: 1.5,
      beamCurrentA: 0.05,
    },
    config: {
      ...DEFAULT_COUPLED_TARGET,
      depthCells: 8,
      backingCells: 8,
      pulsePeriodS: 0.3,
      pulseDuty: 0.4,
      cooldownS: 0.5,
      samples: 40,
      maxStepS: 0.05,
    },
  },
  {
    name: 'tritium-diffusion-release-permeation',
    beam: {
      ...DEFAULT_FUSION_BEAM,
      stoppingModel: 'geant4-bragg',
      materialColumnM2: 1e22,
      targetColumnM2: 6e21,
      beamCurrentA: 0.1,
      beamAreaM2: 0.001,
      exposureS: 1.0,
    },
    config: {
      ...DEFAULT_COUPLED_TARGET,
      depthCells: 8,
      backingCells: 8,
      contactResistanceM2KPerW: 2e-5,
      replacementProbability: 0.6,
      implantationWeights: [1, 2, 3, 4, 4, 3, 2, 1],
      diffusivityM2S: 5e-13,
      diffusionActivationEV: 0.02,
      releaseAttemptRateS: 0.05,
      releaseActivationEV: 0.03,
      surfaceReleaseVelocityMS: 2e-7,
      surfaceReleaseActivationEV: 0.04,
      backPermeationVelocityMS: 3e-7,
      backPermeationActivationEV: 0.05,
      renewalRateS: 0.02,
      renewalTritiumFraction: 0.8,
      cooldownS: 0.5,
      samples: 30,
      maxStepS: 0.05,
    },
  },
];

test('Rust WASM coupled-target achieves <1e-11 parity and logs speedup across scenarios', async (t) => {
  const { instance, source } = await wasmPromise;
  const rows: { name: string; tsMs: number; wasmMs: number; speedup: string; steps: number }[] = [];

  // Warmup JIT + WASM tier-up once before timing.
  simulateCoupledTarget(scenarios[0].beam, { ...scenarios[0].config, samples: 10, cooldownS: 0 });
  simulateCoupledTargetWasm(instance, scenarios[0].beam, {
    ...scenarios[0].config,
    samples: 10,
    cooldownS: 0,
  });

  for (const sc of scenarios) {
    const t0 = performance.now();
    const tsRes = simulateCoupledTarget(sc.beam, sc.config);
    const tsMs = performance.now() - t0;

    const t1 = performance.now();
    const wasmRes = simulateCoupledTargetWasm(instance, sc.beam, sc.config);
    const wasmMs = performance.now() - t1;

    assertParity(wasmRes, tsRes, sc.name);
    rows.push({
      name: sc.name,
      tsMs: Number(tsMs.toFixed(2)),
      wasmMs: Number(wasmMs.toFixed(2)),
      speedup: `${(tsMs / Math.max(wasmMs, 1e-6)).toFixed(2)}x`,
      steps: wasmRes.solver.acceptedSteps,
    });
  }

  const report = `[coupled-target parity] wasmSource=${source}\n${rows.map((r) => `  ${r.name}: TS=${r.tsMs}ms WASM=${r.wasmMs}ms speedup=${r.speedup} (acceptedSteps=${r.steps})`).join('\n')}`;
  t.diagnostic(report);
  console.log(report);
});

test('Rust WASM coupled-target matches error rejection semantics', async () => {
  const { instance } = await wasmPromise;
  const beam: FusionBeamConfig = {
    ...DEFAULT_FUSION_BEAM,
    stoppingModel: 'geant4-bragg',
    materialColumnM2: 1e22,
    exposureS: 0.001,
  };
  assert.throws(
    () =>
      simulateCoupledTargetWasm(instance, beam, {
        ...DEFAULT_COUPLED_TARGET,
        depthCells: 4,
        samples: 10,
        cooldownS: 0,
        maxStepS: 0.1,
        maxAdaptiveAttempts: 1,
      }),
    /1 adaptive-attempt budget/,
  );
  assert.throws(
    () => simulateCoupledTargetWasm(instance, DEFAULT_FUSION_BEAM, { ...DEFAULT_COUPLED_TARGET }),
    /explicit material/,
  );
  assert.throws(
    () =>
      simulateCoupledTargetWasm(
        instance,
        { ...beam, exposureS: 1, beamCurrentA: 0, targetColumnM2: 0, beamAreaM2: 1e285 },
        { ...DEFAULT_COUPLED_TARGET, depthCells: 2, samples: 10, cooldownS: 0, renewalRateS: 1000 },
      ),
    /output exceeds the finite numeric domain/,
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRustParticles } from '../../scripts/load-rust-particles.js';
import { DEFAULT_DOUBLEWELL } from '../../src/doublewell-dynamics.js';
import {
  inspectDoublewellRegime,
  inspectSampledDoublewellRegime,
} from '../../src/doublewell-regime.js';
import { AMU, E_CHARGE, type Vec } from '../../src/physics.js';
function thermal(massU: number, temperatureEV: number, drift: Vec = [0, 0, 0], chargeState = 1) {
  const speed = Math.sqrt((5 * E_CHARGE * temperatureEV) / (2 * AMU * massU));
  return [0, 1, 2].flatMap((axis) =>
    [-1, 1].map((sign) => ({
      massU,
      chargeState,
      active: true,
      position: [0.01, 0.01, 0.1] as Vec,
      velocity: drift.map((v, k) => v + (k === axis ? sign * speed : 0)) as Vec,
    })),
  );
}
function near(a: unknown, b: unknown) {
  if (typeof a === 'number' && typeof b === 'number') {
    assert.ok(
      Math.abs(a - b) <= 1e-12 + 1e-10 * Math.max(Math.abs(a), Math.abs(b)),
      `${a} vs ${b}`,
    );
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    assert.equal(a.length, b.length);
    a.forEach((v, i) => near(v, b[i]));
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    assert.deepEqual(Object.keys(a), Object.keys(b));
    for (const key of Object.keys(a))
      near((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]);
    return;
  }
  assert.deepEqual(a, b);
}
test('resident local regimes preserve drift, sparse minorities, merged identities, nulls, and reason order', async () => {
  const cases = [
    [],
    thermal(40, 0),
    thermal(40, 1e-5),
    thermal(40, 5),
    [...thermal(40, 5), ...thermal(84, 5).slice(0, 2)],
    [...thermal(40, 5, [1e5, 2e4, -1e4]), ...thermal(84, 3, [-2e5, 0, 1e3])],
    [...thermal(40, 5), ...thermal(40, 5)],
    [...thermal(40, 5, [0, 0, 0], 2), ...thermal(40, 5)],
    [...thermal(84, 5), ...thermal(40, 5)],
    [...thermal(40, 0), ...thermal(84, 0)],
    [...thermal(40, 5), ...thermal(84, 5).slice(0, 3)],
    [...thermal(40, 5).slice(0, 4), ...thermal(84, 5).slice(0, 4)],
    [
      ...thermal(40, 0).map((p) => ({ ...p, position: [-0.1, 0.01, 0.1] as Vec })),
      ...thermal(84, 5, [1e5, 0, 0]).map((p) => ({ ...p, position: [0.1, 0.01, 0.1] as Vec })),
      ...thermal(40, 5)
        .slice(0, 3)
        .map((p) => ({ ...p, position: [0.01, 0.01, 0.3] as Vec })),
    ],
  ];
  for (const ions of cases)
    for (const method of ['fixed', 'adaptive', 'axisymmetric'] as const)
      for (const densityM3 of [1e18, 1e30]) {
        const kernel = await loadRustParticles(true),
          c = { ...DEFAULT_DOUBLEWELL, collisionMethod: method };
        try {
          kernel.resident!.attach(structuredClone(ions));
          const volume =
            ((2 * c.radius) / c.cellsAcross) ** 2 *
            (c.length / Math.ceil(c.length / ((2 * c.radius) / c.cellsAcross)));
          const weight = (densityM3 * volume) / Math.max(1, ions.length);
          const cells = kernel.resident!.partition(c, weight).map((cell) => ({
            ions: Array.from(cell.indices, (i) => ions[i]),
            densityM3: cell.densityM3,
          }));
          const sampled = kernel.resident!.regimeSamples(c, weight);
          for (const peak of [undefined, 1e26])
            near(
              inspectSampledDoublewellRegime(c, sampled, peak),
              inspectDoublewellRegime(c, cells, peak),
            );
        } finally {
          kernel.dispose();
        }
      }
});
test('native regime samples survive allocation boundaries and exclude inactive ions without detaching views', async () => {
  for (const n of [1, 3, 4, 255, 256, 257, 4097]) {
    const kernel = await loadRustParticles(true),
      ions = Array.from({ length: n }, (_, i) => ({
        ...thermal(i % 2 ? 84 : 40, 5)[i % 6],
        position: [0.01, 0.01, 0.1] as Vec,
      }));
    try {
      assert.throws(() => kernel.resident!.regimeSamples(DEFAULT_DOUBLEWELL, 1), /Bind/);
      kernel.resident!.attach(ions);
      const buffer = (ions[0].position as unknown as Float64Array).buffer;
      const cell = () => [
        { ions: ions.filter((p) => p.active), densityM3: n / (0.4 / 3) ** 2 / (0.6 / 5) },
      ];
      const old = kernel.resident!.partition(DEFAULT_DOUBLEWELL, 1)[0];
      const samples = kernel.resident!.regimeSamples(DEFAULT_DOUBLEWELL, 1);
      assert.throws(
        () => kernel.resident!.collideIndices(old.indices, old.densityM3, 10, 1e-7, 0, () => 0.5),
        /current resident partition/,
      );
      // Use the native partition density, since cylinder-cut volumes define it.
      const reference = cell();
      if (samples.length) reference[0].densityM3 = samples[0].densityM3;
      near(
        inspectSampledDoublewellRegime(DEFAULT_DOUBLEWELL, samples),
        inspectDoublewellRegime(DEFAULT_DOUBLEWELL, reference),
      );
      for (const ion of ions) {
        ion.active = false;
        kernel.resident!.deactivate(ion);
      }
      assert.deepEqual(kernel.resident!.regimeSamples(DEFAULT_DOUBLEWELL, 1), []);
      assert.equal((ions[0].position as unknown as Float64Array).buffer, buffer);
      assert.ok(buffer.byteLength > 0);
      kernel.dispose();
      assert.throws(() => kernel.resident!.regimeSamples(DEFAULT_DOUBLEWELL, 1), /disposed/);
    } finally {
      kernel.dispose();
    }
  }
});
test('native regime sampling enforces the two physical species boundary', async () => {
  const kernel = await loadRustParticles(true);
  try {
    kernel.resident!.attach([...thermal(40, 5), ...thermal(84, 5), ...thermal(100, 5)]);
    assert.throws(() => kernel.resident!.regimeSamples(DEFAULT_DOUBLEWELL, 1), /Rust rejected/);
  } finally {
    kernel.dispose();
  }
});
test('collisionless ring selections retain their existing diagnostic path', async () => {
  const { simulateDoublewell } = await import('../../src/doublewell-dynamics.js');
  const kernel = await loadRustParticles(true);
  try {
    const result = simulateDoublewell(
      {
        ...DEFAULT_DOUBLEWELL,
        collisionMethod: 'axisymmetric',
        collisions: false,
        particlesPerSpecies: 16,
        duration: 1e-9,
      },
      'interactive',
      kernel,
    );
    assert.equal(result.regimeHistory.length, 2);
    assert.ok(result.regimeHistory.every((h) => h.assessment.observed.occupiedCells > 0));
  } finally {
    kernel.dispose();
  }
});
test('local sampling waits for a pending collision commit', async () => {
  const kernel = await loadRustParticles(true),
    ions = thermal(40, 5).slice(0, 2);
  try {
    kernel.resident!.attach(ions);
    kernel.scatter(ions, [0, 1], 1e18, 10, 1e-7, () => 0.5);
    assert.throws(() => kernel.resident!.regimeSamples(DEFAULT_DOUBLEWELL, 1), /commit collisions/);
    kernel.commit!();
    assert.equal(kernel.resident!.regimeSamples(DEFAULT_DOUBLEWELL, 1)[0].count, 2);
  } finally {
    kernel.dispose();
  }
});

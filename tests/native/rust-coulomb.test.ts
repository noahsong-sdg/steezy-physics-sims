import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRustParticles } from '../../scripts/load-rust-particles.js';
import { collideCoulombCell, type CoulombIon } from '../../src/coulomb.js';
import { DEFAULT_DOUBLEWELL, simulateDoublewell } from '../../src/doublewell-dynamics.js';
import { createRustCoulombKernel } from '../../src/rust-coulomb.js';
import { readFileSync } from 'node:fs';
function stream(seed: number) {
  let state = seed,
    draws = 0;
  return {
    random() {
      draws++;
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    },
    get draws() {
      return draws;
    },
  };
}
function near(a: unknown, b: unknown, path = 'root') {
  if (typeof a === 'number' && typeof b === 'number') {
    assert.ok(
      Math.abs(a - b) <= 1e-10 * Math.max(Math.abs(a), Math.abs(b)) + 1e-12,
      `${path}: ${a} vs ${b}`,
    );
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    assert.equal(a.length, b.length, path);
    a.forEach((x, i) => near(x, b[i], path + '.' + i));
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    assert.deepEqual(Object.keys(a), Object.keys(b));
    for (const key of Object.keys(a))
      near(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
        path + '.' + key,
      );
    return;
  }
  assert.deepEqual(a, b, path);
}
test('Rust TA batches preserve pair results, diagnostics, observers and RNG count', async () => {
  const kernel = await loadRustParticles();
  try {
    for (const n of [0, 1, 2, 3, 16, 127])
      for (const density of [0, Number.MIN_VALUE, 1e-200, 1e18, 1e22]) {
        const initial: CoulombIon[] = Array.from({ length: n }, (_, i) => ({
          massU: i % 2 ? 84 : 40,
          chargeState: i % 3 ? 1 : 2,
          velocity: i < 2 ? [0, 0, 0] : [100 * i, -150 * i, 70 * i],
        }));
        const a = structuredClone(initial),
          b = structuredClone(initial),
          ra = stream(42),
          rb = stream(42),
          pa: number[][] = [],
          pb: number[][] = [];
        const da = collideCoulombCell(
          a,
          density,
          10,
          1e-7,
          () => ra.random(),
          (_a, _b, p) => pa.push(p),
        );
        const db = collideCoulombCell(
          b,
          density,
          10,
          1e-7,
          () => rb.random(),
          (_a, _b, p) => pb.push(p),
          'takizuka-abe',
          kernel,
        );
        near(a, b);
        near(da, db);
        near(pa, pb);
        assert.equal(ra.draws, rb.draws);
      }
  } finally {
    kernel.dispose();
  }
});
test('Rust cell integration preserves complete seeded double-well results', async () => {
  const kernel = await loadRustParticles();
  try {
    for (const method of ['fixed', 'adaptive', 'axisymmetric'] as const) {
      const c = {
        ...DEFAULT_DOUBLEWELL,
        particlesPerSpecies: 32,
        duration: 1e-5,
        collisionMethod: method,
      };
      const a = simulateDoublewell(c),
        b = simulateDoublewell(c, 'interactive', kernel);
      assert.equal(Object.hasOwn(a, 'collisionBackend'), false);
      const { collisionBackend: _, ...reference } = a,
        { collisionBackend: __, ...native } = b;
      near(reference, native);
    }
  } finally {
    kernel.dispose();
  }
});
test('omitted persisted random and scattering selectors retain legacy behavior', async () => {
  const kernel = await loadRustParticles();
  try {
    const c = { ...DEFAULT_DOUBLEWELL, particlesPerSpecies: 32, duration: 1e-5 };
    delete c.randomSource;
    delete c.collisionScattering;
    const { collisionBackend: _, ...a } = simulateDoublewell(JSON.parse(JSON.stringify(c)));
    const { collisionBackend: __, ...b } = simulateDoublewell(
      JSON.parse(JSON.stringify(c)),
      'interactive',
      kernel,
    );
    near(a, b);
  } finally {
    kernel.dispose();
  }
});
test('stale WASM, unsupported angular law and disposed buffers fail explicitly', async () => {
  const bytes = readFileSync(
    new URL(
      '../../scientific/rust-particles/target/wasm32-unknown-unknown/release/mass_particles.wasm',
      import.meta.url,
    ),
  );
  await assert.rejects(createRustCoulombKernel(bytes, 'old sources', 'unused'), /stale/);
  const kernel = await loadRustParticles();
  assert.throws(
    () =>
      simulateDoublewell(
        { ...DEFAULT_DOUBLEWELL, collisionScattering: 'nanbu' },
        'interactive',
        kernel,
      ),
    /Takizuka/,
  );
  kernel.dispose();
  kernel.dispose();
  assert.throws(() => kernel.scatter([], [], 1, 1, 1, () => 0.5), /disposed/);
});
test('Rust scattering retains the reference near basis-axis ties and angular limits', async () => {
  const kernel = await loadRustParticles();
  try {
    for (const velocity of [
      [1000, 0, 0],
      [0, 1000, 0],
      [0, 0, 1000],
      [1000, 1000, 1000],
      [1000, 1000 + 1e-10, 1000 - 1e-10],
      [1e-100, 0, 0],
    ])
      for (const uniform of [0, Number.EPSILON, 0.25, 0.5, 1 - Number.EPSILON]) {
        const initial: CoulombIon[] = [
          { massU: 40, chargeState: 1, velocity: [...velocity] as [number, number, number] },
          { massU: 84, chargeState: 2, velocity: [0, 0, 0] },
        ];
        const a = structuredClone(initial),
          b = structuredClone(initial);
        let na = 0,
          nb = 0;
        const density = velocity[0] === 1e-100 ? 1e-300 : 1e18;
        const da = collideCoulombCell(a, density, 10, 1e-7, () => {
          na++;
          return uniform;
        });
        const db = collideCoulombCell(
          b,
          density,
          10,
          1e-7,
          () => {
            nb++;
            return uniform;
          },
          undefined,
          'takizuka-abe',
          kernel,
        );
        near(a, b);
        near(da, db);
        assert.equal(na, nb);
      }
  } finally {
    kernel.dispose();
  }
});

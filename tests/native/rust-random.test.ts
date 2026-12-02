import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRustParticles } from '../../scripts/load-rust-particles.js';
import { instantiateParticles } from '../../src/rust-coulomb.js';
import { particleSourceFiles, particleBinaryFile } from '../../scripts/rust-particle-plugin.mjs';
import { createRandomStream, type Counter128 } from '../../src/random-stream.js';

test('native buffered source and collision streams exactly match TypeScript across attach and refills', async () => {
  for (const seed of [0, 42, 0xffffffff]) {
    const kernel = await loadRustParticles(true);
    try {
      const actual = kernel.resident!.randomStreams(seed),
        reference = { source: createRandomStream(seed, 0), collision: createRandomStream(seed, 1) };
      for (let i = 0; i < 12000; i++) {
        if (i === 17)
          kernel.resident!.attach(
            Array.from({ length: 4097 }, () => ({
              massU: 40,
              chargeState: 1,
              position: [0, 0, 0.1],
              velocity: [0, 0, 0],
              active: true,
            })),
          );
        assert.equal(actual.source(), reference.source());
        if (i % 3 === 0) assert.equal(actual.collision(), reference.collision());
      }
      assert.throws(() => kernel.resident!.randomStreams(seed), /once/);
      kernel.dispose();
      assert.throws(actual.source, /disposed/);
    } finally {
      kernel.dispose();
    }
  }
  const kernel = await loadRustParticles(true);
  try {
    for (const seed of [-1, 0.5, NaN, Infinity, 4294967296])
      assert.throws(() => kernel.resident!.randomStreams(seed), /uint32/);
  } finally {
    kernel.dispose();
  }
});

test('native Philox preserves carry, final partial buffer, and exhaustion without invalid-state mutation', async () => {
  const source = particleSourceFiles.map((p) => readFileSync(p, 'utf8')).join('');
  const e = await instantiateParticles(readFileSync(particleBinaryFile), source);
  const state = e.mass_particles_alloc(7),
    out = e.mass_particles_alloc(256);
  try {
    const control = new Float64Array(e.memory.buffer, state, 7),
      values = new Float64Array(e.memory.buffer, out, 256);
    const counters: Counter128[] = [
      [0xffffffff, 0, 0, 0],
      [0xffffffff, 0xffffffff, 0, 0],
      [0xffffffff, 0xffffffff, 0xffffffff, 0],
      [0xfffffffe, 0xffffffff, 0xffffffff, 0xffffffff],
      [0xffffffff, 0xffffffff, 0xffffffff, 0xffffffff],
    ];
    for (const counter of counters) {
      control.set([0xffffffff, 0xffffffff, ...counter, 0]);
      const reference = createRandomStream(0xffffffff, 0xffffffff, counter),
        n = e.mass_random_fill(state, 7, out, 256);
      assert.ok(n > 0);
      for (let i = 0; i < n; i++) assert.equal(values[i], reference());
      if (counter[3] === 0xffffffff) {
        assert.throws(reference, /exhausted/);
        assert.equal(e.mass_random_fill(state, 7, out, 256), 0);
      }
    }
    control.set([NaN, 0, 0, 0, 0, 0, 0]);
    values.fill(42);
    const before = [...control];
    assert.equal(e.mass_random_fill(state, 7, out, 256), -1);
    assert.deepEqual([...control], before);
    assert.ok(values.every((v) => v === 42));
  } finally {
    e.mass_particles_free(state, 7);
    e.mass_particles_free(out, 256);
  }
});

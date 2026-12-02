import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRustParticles } from '../../scripts/load-rust-particles.js';
import {
  DEFAULT_DOUBLEWELL,
  simulateDoublewell,
  type DoublewellConfig,
} from '../../src/doublewell-dynamics.js';
function near(a: unknown, b: unknown, path = 'root') {
  if (typeof a === 'number' && typeof b === 'number') {
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      assert.ok(Object.is(a, b), path);
      return;
    }
    assert.ok(
      Math.abs(a - b) <= 1e-10 * Math.max(Math.abs(a), Math.abs(b)) + 1e-12,
      `${path}: ${a} vs ${b}`,
    );
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    assert.equal(a.length, b.length, path);
    a.forEach((v, i) => near(v, b[i], path + '.' + i));
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    assert.deepEqual(Object.keys(a), Object.keys(b), path);
    for (const k of Object.keys(a))
      near((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path + '.' + k);
    return;
  }
  assert.deepEqual(a, b, path);
}
test('resident steps preserve complete seeded physical results', async () => {
  for (const settings of [
    { collisionMethod: 'fixed' },
    { collisionMethod: 'adaptive' },
    {
      boundary: 'closed',
      collisions: false,
      duration: 2e-4,
      rotationMode: 'common',
      rotationRadS: 1e5,
    },
    { boundary: 'open', collisions: false, duration: 2e-4, sourceRadius: 0.19 },
    { boundary: 'closed', collisions: false, voltage: 0, magneticT: 0 },
  ] as Partial<DoublewellConfig>[]) {
    const c = { ...DEFAULT_DOUBLEWELL, particlesPerSpecies: 16, duration: 1e-5, ...settings },
      kernel = await loadRustParticles(true);
    try {
      const frames: number[][][] = [],
        referenceFrames: number[][][] = [];
      const observe =
        (target: number[][][]) =>
        (
          _t: number,
          particles: readonly {
            position: readonly number[];
            velocity: readonly number[];
            active: boolean;
          }[],
        ) => {
          const rows = particles.map((p) => [...p.position, ...p.velocity, Number(p.active)]);
          assert.ok(rows.every((row) => row.every(Number.isFinite)));
          target.push(rows);
        };
      const a = simulateDoublewell(c, 'interactive', undefined, observe(referenceFrames)),
        { collisionBackend: _, ...b } = simulateDoublewell(
          c,
          'interactive',
          kernel,
          observe(frames),
        );
      near(a, b);
      assert.equal(frames.length, referenceFrames.length);
      let positionError = 0,
        velocityError = 0;
      frames.forEach((frame, t) =>
        frame.forEach((row, i) =>
          row.forEach((v, j) => {
            const expected = referenceFrames[t][i][j],
              error = Math.abs(v - expected);
            if (j === 6) assert.equal(v, expected);
            else {
              if (j < 3) positionError = Math.max(positionError, error);
              else velocityError = Math.max(velocityError, error);
              assert.ok(
                error <= 1e-10 * Math.max(Math.abs(v), Math.abs(expected)) + (j < 3 ? 1e-12 : 1e-8),
                `frame ${t}, particle ${i}, component ${j}: ${v} vs ${expected}`,
              );
            }
          }),
        ),
      );
      console.log(
        JSON.stringify({ settings, positionErrorM: positionError, velocityErrorMS: velocityError }),
      );
      assert.ok(kernel.resident!.statistics.bulkParticleSteps > 0);
      if (settings.duration === 2e-4)
        assert.ok(kernel.resident!.statistics.boundaryParticleSteps > 0);
    } finally {
      kernel.dispose();
    }
  }
});
test('resident legacy selectors and timestep refinements retain the reference results', async () => {
  for (const dt of [2e-7, 1e-7, 5e-8]) {
    const c = { ...DEFAULT_DOUBLEWELL, particlesPerSpecies: 16, dt, duration: 1e-5 };
    delete c.randomSource;
    delete c.collisionScattering;
    const kernel = await loadRustParticles(true);
    try {
      const a = simulateDoublewell(JSON.parse(JSON.stringify(c))),
        { collisionBackend: _, ...b } = simulateDoublewell(c, 'interactive', kernel);
      near(a, b);
    } finally {
      kernel.dispose();
    }
  }
});
test('resident arrays remain shared and failed steps preserve their state', async () => {
  const kernel = await loadRustParticles(true),
    ion = {
      massU: 40,
      chargeState: 1,
      position: [0, 0, 0.2] as [number, number, number],
      velocity: [1, 2, 3] as [number, number, number],
      active: true,
    };
  try {
    kernel.resident!.attach([ion]);
    const position = ion.position,
      velocity = ion.velocity;
    kernel.resident!.advance(1e-7, { ...DEFAULT_DOUBLEWELL, voltage: 0, magneticT: 0 }, false);
    assert.equal(position, ion.position);
    assert.equal(velocity, ion.velocity);
    assert.ok(position[0] > 0);
    // A zero-time contact can replace the position array on the same ion object.
    ion.position = [0.1, 0, 0.2];
    kernel.resident!.write(ion, ion);
    assert.equal(
      (ion.position as unknown as Float64Array).buffer,
      (position as unknown as Float64Array).buffer,
    );
    assert.equal(
      (ion.velocity as unknown as Float64Array).buffer,
      (velocity as unknown as Float64Array).buffer,
    );
    assert.equal(ion.position[0], 0.1);
    const before = [...position, ...velocity];
    assert.throws(() => kernel.resident!.advance(NaN, DEFAULT_DOUBLEWELL, false));
    assert.deepEqual([...position, ...velocity], before);
    assert.throws(() => kernel.resident!.attach([ion]), /one ensemble/);
  } finally {
    kernel.dispose();
  }
  assert.throws(() => kernel.resident!.advance(1e-7, DEFAULT_DOUBLEWELL, false), /disposed/);
});
test('resident axisymmetric and Nanbu modes run natively and match TypeScript', async () => {
  for (const extra of [
    { collisionMethod: 'axisymmetric' },
    { collisionScattering: 'nanbu' },
    { collisionMethod: 'axisymmetric', collisionScattering: 'nanbu' },
  ] as const) {
    const config = {
      ...DEFAULT_DOUBLEWELL,
      particlesPerSpecies: 16,
      duration: 2e-6,
      samples: 4,
      ...extra,
    };
    const kernel = await loadRustParticles(true);
    try {
      const native = simulateDoublewell(config, 'interactive', kernel),
        ref = simulateDoublewell(config, 'interactive');
      assert.equal(native.collisions.pairs, ref.collisions.pairs);
      assert.deepEqual(
        native.species.map((s) => [s.active, s.wall, s.end, s.source]),
        ref.species.map((s) => [s.active, s.wall, s.end, s.source]),
      );
    } finally {
      kernel.dispose();
    }
  }
});

test('resident cell diagnostics, conservation and random draws match TypeScript', async () => {
  const { collideCoulombCell } = await import('../../src/coulomb.js');
  const { canonicalMomentum } = await import('../../src/doublewell-orbits.js');
  const { AMU } = await import('../../src/physics.js');
  for (const n of [0, 1, 2, 3, 16, 127])
    for (const density of [0, Number.MIN_VALUE, 1e-200, 1e18, 1e22]) {
      const initial = Array.from({ length: n }, (_, i) => ({
        massU: i % 2 ? 84 : 40,
        chargeState: i % 3 ? 1 : 2,
        position: [0.001 * i, 0.0002 * i, 0.1] as [number, number, number],
        velocity:
          i < 2
            ? ([0, 0, 0] as [number, number, number])
            : ([100 * i, -150 * i, 70 * i] as [number, number, number]),
        active: true,
      }));
      const a = structuredClone(initial),
        b = structuredClone(initial),
        kernel = await loadRustParticles(true);
      const stream = () => {
        let state = 42,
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
      };
      const ra = stream(),
        rb = stream(),
        expected = Array(13).fill(0),
        momentum = (ions: typeof a) =>
          ions.reduce((s, p) => s + canonicalMomentum(p, p, DEFAULT_DOUBLEWELL), 0);
      const before = momentum(a),
        scale =
          a.reduce((s, p) => s + Math.abs(canonicalMomentum(p, p, DEFAULT_DOUBLEWELL)), 0) || 1;
      try {
        kernel.resident!.attach(b);
        const d = collideCoulombCell(
          a,
          density,
          10,
          1e-7,
          () => ra.random(),
          (aa, bb, impulse) => {
            const pa = aa as (typeof a)[number],
              pb = bb as (typeof a)[number];
            const radial =
              Math.hypot(pa.position[0], pa.position[1]) -
              Math.hypot(pb.position[0], pb.position[1]);
            const separation = Math.hypot(...pa.position.map((v, j) => v - pb.position[j]));
            const torque =
              (pa.position[0] - pb.position[0]) * impulse[1] -
              (pa.position[1] - pb.position[1]) * impulse[0];
            expected[7] += Math.abs(torque);
            expected[8] += torque * torque;
            expected[9] += separation ** 2;
            expected[10] = Math.max(expected[10], separation);
            expected[11] += radial ** 2;
            expected[12] = Math.max(expected[12], Math.abs(radial));
          },
        );
        expected.splice(
          0,
          7,
          d.pairs,
          d.maxVariance,
          d.meanVariance,
          d.largeAnglePairs,
          d.unpaired,
          d.zeroRelativePairs,
          momentum(a) - before,
        );
        const actual = [
          ...kernel.resident!.collideCell(b, density, 10, 1e-7, DEFAULT_DOUBLEWELL.magneticT, () =>
            rb.random(),
          ),
        ];
        near(actual, expected);
        near(a, b);
        assert.equal(ra.draws, rb.draws);
        near(
          actual.slice(6, 9).map((v, j) => v / (j === 2 ? scale * scale : scale)),
          expected.slice(6, 9).map((v, j) => v / (j === 2 ? scale * scale : scale)),
        );
        const energy = (ions: typeof a) =>
          ions.reduce((s, p) => s + p.massU * p.velocity.reduce((s, v) => s + v * v, 0), 0);
        const initialEnergy = energy(initial);
        if (initialEnergy) assert.ok(Math.abs(energy(b) - initialEnergy) / initialEnergy < 1e-12);
        for (let j = 0; j < 3; j++) {
          const sum = (ions: typeof a) =>
              ions.reduce((s, p) => s + p.massU * AMU * p.velocity[j], 0),
            momentumScale = initial.reduce(
              (s, p) => s + p.massU * AMU * Math.hypot(...p.velocity),
              0,
            );
          if (momentumScale) assert.ok(Math.abs(sum(b) - sum(initial)) / momentumScale < 1e-12);
        }
      } finally {
        kernel.dispose();
      }
    }
});
test('resident cells reject invalid draws and membership before committing', async () => {
  const kernel = await loadRustParticles(true),
    ions = [0, 1].map((i) => ({
      massU: 40,
      chargeState: 1,
      position: [0, 0, 0.2] as [number, number, number],
      velocity: [1000 * i, 0, 0] as [number, number, number],
      active: true,
    }));
  try {
    kernel.resident!.attach(ions);
    const before = ions.map((p) => [...p.velocity]);
    let draws = 0;
    assert.throws(
      () =>
        kernel.resident!.collideCell(ions, 1e18, 10, 1e-7, 1, () => (++draws === 1 ? 0.5 : NaN)),
      /uniform/,
    );
    assert.deepEqual(
      ions.map((p) => [...p.velocity]),
      before,
    );
    assert.throws(
      () => kernel.resident!.collideCell([ions[0], ions[0]], 1e18, 10, 1e-7, 1, () => 0.5),
      /distinct/,
    );
    assert.throws(
      () => kernel.resident!.collideCell([{ ...ions[0] }], 1e18, 10, 1e-7, 1, () => 0.5),
      /belong/,
    );
    assert.throws(
      () => kernel.resident!.collideCell(ions, -1, 10, 1e-7, 1, () => 0.5),
      /parameters/,
    );
  } finally {
    kernel.dispose();
  }
  assert.throws(() => kernel.resident!.collideCell(ions, 1e18, 10, 1e-7, 1, () => 0.5), /disposed/);
});

test('native partitions preserve cell order, cut volumes, and active membership', async () => {
  const { adaptiveCollisionCells, circleRectangleArea } = await import(
    '../../src/collision-locality.js'
  );
  const ions = Array.from({ length: 160 }, (_, i) => {
    const r = 0.19 * Math.sqrt((i + 0.5) / 160),
      phi = i * 2.399963;
    return {
      massU: 40,
      chargeState: 1,
      position: [r * Math.cos(phi), r * Math.sin(phi), (0.6 * (i % 17)) / 16] as [
        number,
        number,
        number,
      ],
      velocity: [0, 0, 0] as [number, number, number],
      active: i % 7 !== 0,
    };
  });
  const kernel = await loadRustParticles(true);
  try {
    kernel.resident!.attach(ions);
    for (const collisionMethod of ['fixed', 'adaptive'] as const)
      for (const cellsAcross of [2, 3, 12]) {
        const c = { ...DEFAULT_DOUBLEWELL, collisionMethod, cellsAcross, collisionTarget: 16 },
          active = ions.filter((p) => p.active),
          weight = 1e10;
        const native = kernel.resident!.partition(c, weight).map((cell) => ({
          indices: [...cell.indices],
          volumeM3: cell.volumeM3,
          densityM3: cell.densityM3,
        }));
        let reference;
        if (collisionMethod === 'adaptive')
          reference = adaptiveCollisionCells(active, {
            radius: c.radius,
            length: c.length,
            weight,
            target: 16,
            maxDepth: 15,
          });
        else {
          const width = (2 * c.radius) / cellsAcross,
            nz = Math.max(1, Math.ceil(c.length / width)),
            dz = c.length / nz,
            cells = new Map<number, typeof ions>();
          for (const p of active) {
            const ix = Math.min(
                cellsAcross - 1,
                Math.max(0, Math.floor((p.position[0] + c.radius) / width)),
              ),
              iy = Math.min(
                cellsAcross - 1,
                Math.max(0, Math.floor((p.position[1] + c.radius) / width)),
              ),
              iz = Math.min(nz - 1, Math.max(0, Math.floor(p.position[2] / dz))),
              key = ix + cellsAcross * (iy + cellsAcross * iz);
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key)!.push(p);
          }
          reference = [...cells].map(([key, group]) => {
            const ix = key % cellsAcross,
              iy = Math.floor(key / cellsAcross) % cellsAcross,
              volumeM3 =
                circleRectangleArea(
                  -c.radius + ix * width,
                  -c.radius + (ix + 1) * width,
                  -c.radius + iy * width,
                  -c.radius + (iy + 1) * width,
                  c.radius,
                ) * dz;
            return { ions: group, volumeM3, densityM3: (group.length * weight) / volumeM3 };
          });
        }
        near(
          native,
          reference.map((cell) => ({
            indices: cell.ions.map((p) => ions.indexOf(p)),
            volumeM3: cell.volumeM3,
            densityM3: cell.densityM3,
          })),
        );
      }
    ions.forEach((p) => {
      p.active = false;
      kernel.resident!.deactivate(p);
    });
    assert.deepEqual(kernel.resident!.partition(DEFAULT_DOUBLEWELL, 1e10), []);
    assert.deepEqual(kernel.resident!.moments({ ...DEFAULT_DOUBLEWELL, particlesPerSpecies: 80 }), {
      energyJ: 0,
      canonicalMomentum: 0,
      species: [0, 1].map(() => ({
        active: 0,
        meanRadius: null,
        temperatureEV: null,
        rotationRadS: null,
        meanCanonicalMomentum: null,
      })),
    });
  } finally {
    kernel.dispose();
  }
});

test('partitions retain shared views across allocation size boundaries', async () => {
  for (const n of [16, 255, 256, 257, 2048, 4096, 4097]) {
    const ions = Array.from({ length: n }, (_, i) => ({
        massU: 40,
        chargeState: 1,
        position: [0.1 * Math.cos(i), 0.1 * Math.sin(i), (0.6 * (i % 17)) / 17] as [
          number,
          number,
          number,
        ],
        velocity: [0, 0, 0] as [number, number, number],
        active: true,
      })),
      kernel = await loadRustParticles(true);
    try {
      kernel.resident!.attach(ions);
      const view = ions[0].position as unknown as Float64Array,
        buffer = view.buffer,
        bytes = buffer.byteLength;
      for (const collisionMethod of ['fixed', 'adaptive'] as const) {
        const cells = kernel.resident!.partition({ ...DEFAULT_DOUBLEWELL, collisionMethod }, 1e10);
        assert.equal(
          cells.reduce((s, c) => s + c.indices.length, 0),
          n,
        );
        assert.equal(buffer.byteLength, bytes);
        assert.equal(view[0], 0.1);
        assert.equal(kernel.resident!.statistics.wasmMemoryBytes, bytes);
      }
    } finally {
      kernel.dispose();
    }
  }
});

test('indexed collisions reject fabricated and expired partitions and invalid parameters', async () => {
  const kernel = await loadRustParticles(true),
    ions = [0, 1].map((i) => ({
      massU: 40,
      chargeState: 1,
      position: [0, 0, 0.2] as [number, number, number],
      velocity: [1000 * i, 0, 0] as [number, number, number],
      active: true,
    }));
  try {
    kernel.resident!.attach(ions);
    const stale = kernel.resident!.partition(DEFAULT_DOUBLEWELL, 1e10)[0].indices;
    const current = kernel.resident!.partition(DEFAULT_DOUBLEWELL, 1e10)[0].indices;
    for (const indices of [stale, new Float64Array([0, 0])])
      assert.throws(
        () => kernel.resident!.collideIndices(indices, 1e18, 10, 1e-7, 1, () => 0.5),
        /current resident partition/,
      );
    const before = ions.map((p) => [...p.velocity]);
    assert.throws(
      () => kernel.resident!.collideIndices(current, -1, 10, 1e-7, 1, () => 0.5),
      /parameters/,
    );
    assert.deepEqual(
      ions.map((p) => [...p.velocity]),
      before,
    );
  } finally {
    kernel.dispose();
  }
});
test('resident steps return only ordered active boundary candidates and reset each batch', async () => {
  const kernel = await loadRustParticles(true),
    r = kernel.resident!,
    model = { ...DEFAULT_DOUBLEWELL, radius: 1, length: 2, voltage: 0, magneticT: 0 };
  const make = (x: number, z: number, vx: number, vz: number, active = true) => ({
    massU: 40,
    chargeState: 1,
    position: [x, 0, z] as [number, number, number],
    velocity: [vx, 0, vz] as [number, number, number],
    active,
  });
  const ions = [
    make(0, 1, 1, 0),
    make(0.99, 1, 100, 0, false),
    make(0.99, 1, 100, 0),
    make(0, 1, 0, 200),
    make(0, 0, 0, -1),
    make(-0.99, 1, -100, 0),
  ];
  try {
    r.attach(ions);
    const position = ions[0].position,
      buffer = (position as unknown as Float64Array).buffer,
      bytes = r.statistics.wasmMemoryBytes;
    assert.deepEqual([...r.advance(0.01, model, false)], [2, 3, 4, 5]);
    assert.equal(r.statistics.bulkParticleSteps, 1);
    assert.equal(r.statistics.boundaryParticleSteps, 4);
    for (const p of ions) r.write(p, { position: [0, 0, 1], velocity: [0, 0, 0] });
    assert.deepEqual([...r.advance(0.01, model, false)], []);
    assert.equal(r.statistics.bulkParticleSteps, 6);
    assert.equal(r.statistics.boundaryParticleSteps, 4);
    for (const p of ions) r.write(p, { position: [1, 0, 1], velocity: [0, 0, 0] });
    assert.deepEqual([...r.advance(0.01, model, true)], [0, 2, 3, 4, 5]);
    r.write(ions[3], { position: [0, 0, 2], velocity: [0, 0, 1] });
    assert.deepEqual([...r.advance(0.01, model, true)], [0, 2, 4, 5]);
    assert.ok(ions[3].position[2] < 2);
    assert.equal(r.statistics.wasmMemoryBytes, bytes);
    assert.equal((ions[0].position as unknown as Float64Array).buffer, buffer);
    assert.equal(ions[0].position[0], position[0]);
    assert.ok(buffer.byteLength > 0);
  } finally {
    kernel.dispose();
  }
  const empty = await loadRustParticles(true);
  try {
    empty.resident!.attach([]);
    assert.deepEqual([...empty.resident!.advance(0.01, model, false)], []);
  } finally {
    empty.dispose();
  }
});
test('fixed partitions reject nonfinite active positions and recover without stale cells', async () => {
  const kernel = await loadRustParticles(true),
    r = kernel.resident!;
  const ions = [0, 1, 2].map((i) => ({
    massU: 40,
    chargeState: 1,
    position: [i * 0.05, 0, 0.2] as [number, number, number],
    velocity: [0, 0, 0] as [number, number, number],
    active: true,
  }));
  try {
    r.attach(ions);
    const expected = r
      .partition(DEFAULT_DOUBLEWELL, 1)
      .map((c) => ({ indices: [...c.indices], volumeM3: c.volumeM3 }));
    for (const value of [NaN, Infinity, -Infinity])
      for (const axis of [0, 1, 2]) {
        const previous = r.partition(DEFAULT_DOUBLEWELL, 1)[0].indices;
        const before = ions[2].position[axis];
        ions[2].position[axis] = value;
        assert.throws(() => r.partition(DEFAULT_DOUBLEWELL, 1));
        assert.ok(Object.is(ions[2].position[axis], value));
        assert.throws(
          () => r.collideIndices(previous, 1e18, 10, 1e-7, 0.06, () => 0.5),
          /current resident partition/,
        );
        ions[2].position[axis] = before;
        near(
          r
            .partition(DEFAULT_DOUBLEWELL, 1)
            .map((c) => ({ indices: [...c.indices], volumeM3: c.volumeM3 })),
          expected,
        );
      }
  } finally {
    kernel.dispose();
  }
});
test('resident pair preparation rejects nonfinite shared velocities before committing', async () => {
  const kernel = await loadRustParticles(true),
    r = kernel.resident!;
  const ions = [0, 1, 2, 3].map((i) => ({
    massU: 40,
    chargeState: 1,
    position: [0.001 * i, 0, 0.2] as [number, number, number],
    velocity: [1000 * i, 100, -200] as [number, number, number],
    active: true,
  }));
  try {
    r.attach(ions);
    const members = r.partition(DEFAULT_DOUBLEWELL, 1)[0].indices;
    for (const value of [NaN, Infinity, -Infinity])
      for (const axis of [0, 1, 2]) {
        const saved = ions.map((p) => [...p.velocity]);
        ions[3].velocity[axis] = value;
        assert.throws(() => r.collideIndices(members, 1e18, 10, 1e-7, 0.06, () => 0.5));
        for (let i = 0; i < 3; i++) assert.deepEqual([...ions[i].velocity], saved[i]);
        assert.ok(Object.is(ions[3].velocity[axis], value));
        ions[3].velocity[axis] = saved[3][axis];
      }
    r.collideIndices(members, 1e18, 10, 1e-7, 0.06, () => 0.5);
    assert.ok(ions.every((p) => p.velocity.every(Number.isFinite)));
  } finally {
    kernel.dispose();
  }
});

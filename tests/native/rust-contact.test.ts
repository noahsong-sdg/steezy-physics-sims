import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRustParticles } from '../../scripts/load-rust-particles.js';
import { advanceDoublewell, type DoublewellModel } from '../../src/doublewell-orbits.js';
import { AMU, E_CHARGE, type Particle } from '../../src/physics.js';
const species = { massU: 40, chargeState: 1 };
const base: DoublewellModel = { radius: 1, length: 2, magneticT: 0, voltage: 0, quadraticShape: 1 };
function compare(
  a: ReturnType<typeof advanceDoublewell>,
  b: ReturnType<typeof advanceDoublewell>,
  dt: number,
) {
  assert.equal(a.hit?.destination, b.hit?.destination);
  assert.ok(
    Math.abs(a.elapsedS - b.elapsedS) <= 1e-14 * dt + 1e-20,
    `${a.elapsedS} vs ${b.elapsedS}`,
  );
  for (let k = 0; k < 3; k++) {
    assert.ok(
      Math.abs(a.particle.position[k] - b.particle.position[k]) <=
        1e-12 + 1e-10 * Math.abs(b.particle.position[k]),
    );
    assert.ok(
      Math.abs(a.particle.velocity[k] - b.particle.velocity[k]) <=
        1e-8 + 1e-10 * Math.abs(b.particle.velocity[k]),
    );
  }
}
test('native contacts retain ballistic exits, exact ties, zero-time launches, periodic motion, and inputs', async () => {
  const kernel = await loadRustParticles(true);
  try {
    for (const position of [
      [0, 0, 0.1],
      [0.9, 0, 1],
      [1, 0, 1],
      [0, 0, 0],
      [0, 0, 2],
    ])
      for (const velocity of [
        [2000, 0, 3000],
        [100, 0, 3000],
        [0, 0, -1000],
        [-200, 1000, 30],
        [0, 0, 0],
      ])
        for (const periodic of [false, true]) {
          const p: Particle = {
            position: [...position] as [number, number, number],
            velocity: [...velocity] as [number, number, number],
          };
          const saved = structuredClone(p),
            actual = kernel.resident!.contact(p, species, 0.001, base, periodic);
          compare(
            actual,
            advanceDoublewell(
              structuredClone(p),
              species,
              0.001,
              base,
              periodic ? 'periodic' : 'absorbing',
            ),
            0.001,
          );
          assert.deepEqual(p, saved);
        }
    // Equal axial and wall times must retain the original axial priority.
    const p: Particle = { position: [0, 0, 1], velocity: [1, 0, 1] };
    assert.equal(kernel.resident!.contact(p, species, 1, base, false).hit?.destination, 'end');
  } finally {
    kernel.dispose();
  }
});
test('native narrow crossings, exact tangencies, near misses, and earlier axial exits match TypeScript', async () => {
  const kernel = await loadRustParticles(true);
  try {
    for (const magneticT of [0.1, -0.1])
      for (const offset of [1e-7, 0, -1e-8, -1e-15])
        for (const vz of [0, 1e8]) {
          const m = { ...base, magneticT },
            omega = (E_CHARGE * magneticT) / (40 * AMU),
            dt = 0.079 / Math.abs(omega),
            rho = 0.1,
            theta = 2 * Math.atan((omega * dt) / 32);
          const p: Particle = {
            position: [0.9 + offset + rho * Math.cos(theta), rho * Math.sin(theta), 1],
            velocity: [omega * rho * Math.sin(theta), -omega * rho * Math.cos(theta), vz],
          };
          let expected: ReturnType<typeof advanceDoublewell>;
          try {
            expected = advanceDoublewell(structuredClone(p), species, dt, m);
          } catch (error) {
            assert.match(String(error), /Unresolved grazing/);
            assert.throws(
              () => kernel.resident!.contact(p, species, dt, m, false),
              /Unresolved grazing/,
            );
            continue;
          }
          compare(kernel.resident!.contact(p, species, dt, m, false), expected, dt);
        }
  } finally {
    kernel.dispose();
  }
});
test('native quartic contacts and full impact states retain the fractional-step reference', async () => {
  const kernel = await loadRustParticles(true),
    m = { radius: 0.2, length: 2, magneticT: 0.06, voltage: 20, quadraticShape: 1.2 };
  try {
    for (const massU of [7, 40, 84])
      for (const chargeState of [1, 2])
        for (const vx of [-100, 100, 1000])
          for (const vy of [-8000, 0, 8000])
            for (const dt of [1e-7, 5e-8]) {
              const p: Particle = { position: [0.19999, 0, 1], velocity: [vx, vy, 30] },
                ion = { massU, chargeState };
              compare(
                kernel.resident!.contact(p, ion, dt, m, false),
                advanceDoublewell(p, ion, dt, m),
                dt,
              );
            }
  } finally {
    kernel.dispose();
  }
});
test('native gyro impact times converge against an independent circular orbit', async () => {
  const kernel = await loadRustParticles(true),
    m = { ...base, radius: 0.5, magneticT: 0.1 },
    initial: Particle = { position: [0.49, 0, 1], velocity: [3000, 100, 0] };
  const omega = (E_CHARGE * m.magneticT) / (40 * AMU);
  const radius = (t: number) =>
    Math.hypot(
      0.49 + (3000 * Math.sin(omega * t) + 100 * (1 - Math.cos(omega * t))) / omega,
      (100 * Math.sin(omega * t) - 3000 * (1 - Math.cos(omega * t))) / omega,
    );
  let lo = 0,
    hi = 5e-6;
  for (let i = 0; i < 65; i++) {
    const mid = (lo + hi) / 2;
    if (radius(mid) > 0.5) hi = mid;
    else lo = mid;
  }
  const exact = (lo + hi) / 2;
  const errors: number[] = [];
  try {
    for (const dt of [8e-8, 4e-8, 2e-8]) {
      let p = structuredClone(initial),
        time = 0,
        found = false;
      for (let i = 0; i < 1000; i++) {
        const next = kernel.resident!.contact(p, species, dt, m, false);
        if (next.hit) {
          errors.push(Math.abs(time + next.elapsedS - exact));
          found = true;
          break;
        }
        p = next.particle;
        time += dt;
      }
      assert.ok(found);
    }
    assert.ok(errors[0] > 3.5 * errors[1]);
    assert.ok(errors[1] > 3.5 * errors[2]);
    assert.ok(errors[2] < 2e-11);
  } finally {
    kernel.dispose();
  }
});
test('native contacts match randomized near-wall and surface states without changing error decisions', async () => {
  const { createRandomStream } = await import('../../src/random-stream.js');
  const random = createRandomStream(20261128, 17),
    kernel = await loadRustParticles(true);
  try {
    for (let i = 0; i < 3000; i++) {
      const angle = 2 * Math.PI * random(),
        radius = 0.2 * (1 - (i % 20 === 0 ? 0 : random() * 1e-3));
      const p: Particle = {
        position: [
          radius * Math.cos(angle),
          radius * Math.sin(angle),
          i % 50 === 0 ? 0 : 2 * random(),
        ],
        velocity: [1e5 * (random() - 0.5), 1e5 * (random() - 0.5), 2e4 * (random() - 0.5)],
      };
      const m = {
          radius: 0.2,
          length: 2,
          magneticT: i % 2 ? 0.06 : -0.06,
          voltage: i % 3 ? 20 : 0,
          quadraticShape: 1.2,
        },
        ion = { massU: [7, 40, 84][i % 3], chargeState: (i % 2) + 1 },
        dt = i % 2 ? 1e-7 : 2e-8;
      let expected: ReturnType<typeof advanceDoublewell> | undefined, error: unknown;
      try {
        expected = advanceDoublewell(structuredClone(p), ion, dt, m);
      } catch (e) {
        error = e;
      }
      if (error) {
        assert.throws(() => kernel.resident!.contact(p, ion, dt, m, false), /Unresolved/);
        continue;
      }
      try {
        compare(kernel.resident!.contact(p, ion, dt, m, false), expected!, dt);
      } catch (e) {
        throw new Error(`Near-wall sample ${i}: ${JSON.stringify({ p, ion, dt, m })}`, {
          cause: e,
        });
      }
    }
  } finally {
    kernel.dispose();
  }
});
test('contact calls retain bound particle views and reject use after disposal', async () => {
  const kernel = await loadRustParticles(true),
    resident = kernel.resident!;
  const ions = [0, 1].map((i) => ({
    ...species,
    position: [0.9, 0, 1] as [number, number, number],
    velocity: [1000, i, 0] as [number, number, number],
    active: true,
  }));
  resident.attach(ions);
  const position = ions[0].position,
    buffer = (position as unknown as Float64Array).buffer,
    bytes = resident.statistics.wasmMemoryBytes;
  try {
    for (let i = 0; i < 100; i++) resident.contact(ions[0], species, 0.001, base, false);
    assert.equal(resident.statistics.wasmMemoryBytes, bytes);
    assert.equal(ions[0].position, position);
    assert.ok(buffer.byteLength > 0);
    assert.equal(position[0], 0.9);
    assert.throws(() => resident.contact(ions[0], species, 0, base, false));
  } finally {
    kernel.dispose();
  }
  assert.throws(() => resident.contact(ions[0], species, 0.001, base, false), /disposed/i);
  kernel.dispose();
});

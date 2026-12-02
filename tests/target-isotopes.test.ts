import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceTargetIsotope } from '../src/target-isotopes.js';

test('small reaction transfers retain populations and site conservation over many steps', () => {
  let t = { values: [1, 0.7], roundoff: [0, 0] },
    v = { values: [0, 0], roundoff: [0, 0] };
  const reaction = [1e-14, 2e-14],
    steps = 100000;
  for (let i = 0; i < steps; i++) {
    t = advanceTargetIsotope(
      t.values,
      t.roundoff,
      reaction.map((x) => -x),
      [0, 0],
      [0],
      1,
    );
    v = advanceTargetIsotope(v.values, v.roundoff, reaction, [0, 0], [0], 1);
  }
  for (let i = 0; i < 2; i++) {
    const initial = i === 0 ? 1 : 0.7;
    assert.ok(Math.abs(t.values[i] - (initial - steps * reaction[i])) <= 2 * Number.EPSILON);
    assert.ok(Math.abs(t.values[i] + v.values[i] - initial) <= 2 * Number.EPSILON);
  }
});

test('losses smaller than the rounding of one remain in the backward Euler solution', () => {
  let state = { values: [1], roundoff: [0] };
  const rate = 1e-12,
    dt = 1e-4,
    steps = 100000;
  for (let i = 0; i < steps; i++)
    state = advanceTargetIsotope(state.values, state.roundoff, [0], [rate], [], dt);
  const exact = Math.exp(-steps * Math.log1p(dt * rate));
  assert.ok(Math.abs(state.values[0] - exact) <= 2 * Number.EPSILON);
  assert.ok(state.values[0] < 1);
});

test('diffusion and loss match independent two-cell mean and difference modes', () => {
  for (const diffusion of [0, 2, 1e18])
    for (const loss of [1e-14, 0.7, 1e18]) {
      const dt = 0.2,
        old = [0.8, 0.2],
        source = [0.03, 0.01];
      const result = advanceTargetIsotope(old, [0, 0], source, [loss, loss], [diffusion], dt);
      const mean = (old[0] + old[1] + source[0] + source[1]) / (2 * (1 + dt * loss));
      const difference =
        (old[0] - old[1] + source[0] - source[1]) / (1 + dt * loss + 2 * dt * diffusion);
      result.values.forEach((value, i) =>
        assert.ok(Math.abs(value - (mean + ((i === 0 ? 1 : -1) * difference) / 2)) < 1e-15),
      );
      assert.ok(result.values.every((v) => v >= 0));
    }
});

test('mixed reaction, replacement, release, renewal and diffusion preserve raw site packing', () => {
  for (const diffusion of [1e-8, 0.37, 1e15]) {
    let t = { values: [0.7, 0.2], roundoff: [0, 0] },
      d = { values: [0.3, 0.8], roundoff: [0, 0] },
      v = { values: [0, 0], roundoff: [0, 0] };
    const dt = 1e-4,
      b = 1e-8,
      release = 1e-7,
      renewal = 2e-7,
      fusion = [1e-13, 2e-13];
    for (let i = 0; i < 5000; i++) {
      const loss = [b + release + renewal, b + release + renewal];
      t = advanceTargetIsotope(
        t.values,
        t.roundoff,
        fusion.map((f) => -f + dt * renewal * 0.6),
        loss,
        [diffusion],
        dt,
      );
      d = advanceTargetIsotope(
        d.values,
        d.roundoff,
        [dt * (b + renewal * 0.4), dt * (b + renewal * 0.4)],
        loss,
        [diffusion],
        dt,
      );
      v = advanceTargetIsotope(
        v.values,
        v.roundoff,
        fusion.map((f, k) => f + dt * release * (t.values[k] + d.values[k])),
        [b + renewal, b + renewal],
        [diffusion],
        dt,
      );
      for (let k = 0; k < 2; k++)
        assert.ok(Math.abs(t.values[k] + d.values[k] + v.values[k] - 1) < 64 * Number.EPSILON * 2);
      assert.ok([...t.values, ...d.values, ...v.values].every((x) => x >= 0));
    }
  }
});

test('repeated sources and losses match the independent backward Euler geometric series', () => {
  for (const rate of [1e-12, 0.7, 1e12]) {
    const dt = 0.001,
      steps = 1000,
      source = dt * rate * 0.3;
    let state = { values: [0.8], roundoff: [0] };
    for (let i = 0; i < steps; i++)
      state = advanceTargetIsotope(state.values, state.roundoff, [source], [rate], [], dt);
    const decay = Math.exp(-steps * Math.log1p(dt * rate));
    const expected = 0.8 * decay + 0.3 * -Math.expm1(-steps * Math.log1p(dt * rate));
    assert.ok(Math.abs(state.values[0] - expected) < 1e-15);
  }
});

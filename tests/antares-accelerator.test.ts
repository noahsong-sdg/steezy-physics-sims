import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACCELERATOR_CONCEPTS, acceleratorValue } from '../src/antares-accelerator.js';

test('charge forces vanish for the neutral test particle and scale with the field', () => {
  for (const concept of ['electric', 'magnetic'] as const) {
    assert.equal(acceleratorValue(concept, 0, false), 0);
    assert.equal(acceleratorValue(concept, 2, false), 2 * acceleratorValue(concept, 1, false));
    assert.equal(acceleratorValue(concept, 4, true), 0);
  }
});
test('collision survival has the expected Poisson limits independent of the charge toggle', () => {
  assert.equal(acceleratorValue('vacuum', 0, false), 1);
  assert.ok(Math.abs(acceleratorValue('vacuum', Math.log(2), false) - 0.5) < 1e-12);
  assert.equal(acceleratorValue('vacuum', 2, true), acceleratorValue('vacuum', 2, false));
  for (const concept of ACCELERATOR_CONCEPTS)
    for (const x of [-1, 5, NaN, Infinity])
      assert.throws(() => acceleratorValue(concept.id, x, false), RangeError);
});

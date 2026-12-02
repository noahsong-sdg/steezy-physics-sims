import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { arrivalCurves } from '../src/ensemble.js';
import { DEFAULT_CONFIG, simulate } from '../src/physics.js';

function page(t: any) {
  const page = new JSDOM(readFileSync('index.html', 'utf8'));
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: page.window.document,
  });
  t.after(() => {
    page.window.close();
    if (prior) Object.defineProperty(globalThis, 'document', prior);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  return page;
}

test('actual thermal-source outcome curves conserve injected probability through every competing event', () => {
  const result = simulate({
    ...DEFAULT_CONFIG,
    particlesPerSpecies: 24,
    distribution: 'thermal',
    parallelEV: 0.01,
    axialTemperatureEV: 2,
    duration: 5e-5,
    seed: 714,
  });
  assert.ok(
    result.species.every((s) => s.source > 0),
    'exercise immediate competing source returns',
  );
  const curves = arrivalCurves(result);
  for (const label of ['A', 'B']) {
    const incidence = curves.filter((c) => c.yLabel === `Fraction of injected ${label} ions`);
    assert.equal(incidence.length, 4);
    for (let i = 0; i < incidence[0].x.length; i++)
      assert.ok(Math.abs(incidence.reduce((sum, c) => sum + c.y[i], 0) - 1) < 1e-14);
    const s = result.species[label === 'A' ? 0 : 1];
    for (const d of ['end', 'wall', 'source'] as const) {
      const c = incidence.find((c) => c.label === `${label} ${d}`)!;
      assert.equal(c.y.at(-1), s[d] / s.injected);
      for (let i = 1; i < c.y.length; i++) assert.ok(c.y[i] >= c.y[i - 1]);
    }
  }
});

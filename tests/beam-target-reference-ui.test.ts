import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { setupBeamTargetReference } from '../src/beam-target-reference-ui.js';
import data from '../web-assets/marathon-reference/salamander-beam-target.json' with { type: 'json' };

test('recorded SALAMANDER cases show source scope, both backings and bounded heating', () => {
  const dom = new JSDOM('<div id="host"></div>'),
    host = dom.window.document.getElementById('host')!;
  const ui = setupBeamTargetReference(host, data);
  assert.equal(ui.panel.open, false);
  assert.equal(ui.select!.options.length, 2);
  assert.match(host.textContent!, /do not follow the current controls/);
  assert.match(host.textContent!, /select Radiation heating in Settings/);
  assert.match(host.textContent!, /same example thermal coefficients/);
  assert.match(host.textContent!, /spatial map is unresolved/);
  const value = (name: string) =>
    [...host.querySelectorAll('dt')].find((n) => n.textContent === name)!.nextElementSibling!
      .textContent;
  assert.equal(value('Resolved nuclear heat'), '183.46 µW');
  assert.equal(value('Film neutron heat'), '18.455 nW');
  ui.select!.value = 'stainless316';
  ui.select!.dispatchEvent(new dom.window.Event('change'));
  assert.equal(value('Resolved nuclear heat'), '211.4 µW');
  assert.equal(value('Assumed backing density'), '8 g/cm³');
  assert.equal(
    host.querySelector('a[download]')!.getAttribute('href'),
    '/marathon-reference/salamander-beam-target.json',
  );
  dom.window.close();
});

test('old or unqualified reference data cannot display qualified heating results', () => {
  for (const change of [
    (v: typeof data) => (v.schemaVersion = 0),
    (v: typeof data) => (v.qualified = false),
    (v: typeof data) => (v.cases[0].controllerTemperatureBudgetK = 0.001),
  ]) {
    const stale = structuredClone(data);
    change(stale);
    const dom = new JSDOM('<div id="host"></div>'),
      host = dom.window.document.getElementById('host')!;
    const ui = setupBeamTargetReference(host, stale);
    assert.equal(ui.select, null);
    assert.equal(host.querySelector('dl'), null);
    assert.match(host.textContent!, /has not passed/);
    dom.window.close();
  }
});

test('published curves retain beam shutoff and the qualified source and error budgets', () => {
  assert.equal(data.beam.beamEnergyKeV, 100);
  assert.equal(data.beam.materialColumnM2, 1e21);
  assert.equal(data.thermal.filmThicknessM, 1e-6);
  assert.equal(data.thermal.backingThicknessM, 0.001);
  for (const c of data.cases) {
    assert.ok(c.controllerTemperatureBudgetK < 0.001);
    assert.ok(c.sourceSensitivityBoundK < 1e-6);
    assert.ok(c.filmWorstRelativeSE < 0.05);
    assert.equal(c.curve.timeS[0], 0);
    assert.equal(c.curve.timeS.at(-1), 15);
    assert.ok(c.curve.timeS.includes(10));
    assert.equal(c.curve.maximumK.length, c.curve.timeS.length);
    assert.equal(c.curve.backK.length, c.curve.timeS.length);
    assert.ok(c.curve.maximumK.every(Number.isFinite));
  }
});

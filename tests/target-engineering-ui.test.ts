import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { setupTargetEngineeringReference } from '../src/target-engineering-ui.js';
import data from '../web-assets/marathon-reference/target-engineering.json' with { type: 'json' };

test('engineering references retain both conditional cases and never imply live qualification', (t) => {
  const dom = new JSDOM('<div id="host"></div>');
  t.after(() => dom.window.close());
  const host = dom.window.document.getElementById('host')!;
  const ui = setupTargetEngineeringReference(host, data);
  assert.equal(ui.select!.options.length, 2);
  assert.match(host.textContent!, /do not follow the current controls/);
  assert.match(host.textContent!, /no experimental device validation/);
  assert.match(host.textContent!, /310.6/);
  ui.select!.value = 'stainless316';
  ui.select!.dispatchEvent(new dom.window.Event('change'));
  assert.match(host.textContent!, /317.07/);
  assert.match(host.textContent!, /fatigue/);
});

test('stale and unconverged engineering results do not display quantitative values', (t) => {
  const dom = new JSDOM('<div id="host"></div>');
  t.after(() => dom.window.close());
  const host = dom.window.document.getElementById('host')!;
  for (const packet of [
    { ...data, schemaVersion: 0 },
    { ...data, qualified: true },
    { ...data, cases: data.cases.map((c) => ({ ...c, temperatureConverged: false })) },
  ]) {
    host.replaceChildren();
    const ui = setupTargetEngineeringReference(host, packet);
    assert.equal(ui.select, null);
    assert.match(host.textContent!, /do not pass/);
    assert.doesNotMatch(host.textContent!, /Peak target/);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { setupModelScope } from '../src/model-scope-ui.js';
import { setupBeamTargetReference } from '../src/beam-target-reference-ui.js';
import data from '../web-assets/marathon-reference/salamander-beam-target.json' with { type: 'json' };

test('scope distinguishes live controls, saved references and illustrative animation', () => {
  const dom = new JSDOM('<main></main>');
  const host = dom.window.document.querySelector('main')!;
  const panel = setupModelScope(host);
  assert.equal(panel.open, false);
  assert.match(host.textContent!, /do not follow the current controls/);
  assert.match(host.textContent!, /remain illustrative/);
  assert.match(host.textContent!, /does not establish company hardware performance/);
  assert.equal(panel.querySelectorAll('section').length, 3);
  dom.window.close();
});

test('legacy numerically qualified reference cannot imply measured device validation', () => {
  const dom = new JSDOM('<main></main>');
  const host = dom.window.document.querySelector('main')!;
  assert.equal(data.qualified, true);
  setupBeamTargetReference(host, data);
  assert.match(host.textContent!, /Numerical temperature checks passed for this fixed source/);
  assert.match(host.textContent!, /Experimental device validation is unavailable/);
  assert.doesNotMatch(host.textContent!, /verified live case/);
  dom.window.close();
});

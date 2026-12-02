import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  ANTARES_DERIVATIONS,
  derivationMarkup,
  equationButton,
} from '../src/antares-derivations.js';
import { REACTOR_READING, ACCELERATOR_READING } from '../src/antares-reading.js';
import { ANTARES_COMPONENTS } from '../src/antares-lessons.js';
import { ACCELERATOR_CONCEPTS } from '../src/antares-accelerator.js';
test('each teaching model has a valid mathematical derivation and a continuous explanation', () => {
  for (const topic of [...ANTARES_COMPONENTS, ...ACCELERATOR_CONCEPTS]) {
    assert.ok(ANTARES_DERIVATIONS[topic.id]);
    const paragraphs =
      topic.id in REACTOR_READING
        ? REACTOR_READING[topic.id as keyof typeof REACTOR_READING]
        : ACCELERATOR_READING[topic.id as keyof typeof ACCELERATOR_READING];
    assert.ok(paragraphs.length >= 3);
  }
  for (const [id, d] of Object.entries(ANTARES_DERIVATIONS)) {
    const dom = new JSDOM(derivationMarkup(id));
    assert.equal(dom.window.document.querySelectorAll('math').length, d.steps.length);
    assert.ok(d.setting.length);
    assert.ok(d.interpretation.length);
    dom.window.close();
  }
});
test('equation triggers escape their label and identify a derivation dialog', () => {
  const dom = new JSDOM(equationButton('cycle', 'η < 1 & Th > Tc'));
  const button = dom.window.document.querySelector('button')!;
  assert.equal(button.dataset.antaresDerivation, 'cycle');
  assert.equal(button.getAttribute('aria-haspopup'), 'dialog');
  assert.match(button.textContent!, /η < 1 & Th > Tc/);
  assert.equal(dom.window.document.querySelectorAll('script').length, 0);
  dom.window.close();
});

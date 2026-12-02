import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  PROJECT_ROUTES,
  MODEL_CASES,
  checkModelCase,
  mountProjectPractice,
} from '../src/project-learning.js';

test('model choice requires a matching model and supported observable, not an attractive performance claim', () => {
  for (const item of MODEL_CASES) {
    assert.equal(checkModelCase(item.id, item.model, item.claim).passed, true);
    assert.equal(checkModelCase(item.id, item.model, 'purity').passed, false);
  }
  assert.equal(checkModelCase('unsupported', 'gyro', 'orbit').passed, false);
  assert.equal(checkModelCase('equilibrium', 'doublewell-dynamics', 'profile').passed, false);
  assert.throws(() => checkModelCase('missing', 'none', 'missing'), RangeError);
  assert.equal(new Set(PROJECT_ROUTES.map((route) => route.id)).size, 8);
  for (const route of PROJECT_ROUTES) assert.ok(route.first && route.exit && route.prerequisite);
});

test('changing a case or answer clears practice feedback and notes never grant competence', (t) => {
  const dom = new JSDOM('<section></section>');
  t.after(() => dom.window.close());
  const host = dom.window.document.querySelector('section')!;
  mountProjectPractice(host);
  const choose = (selector: string, value: string) => {
    const select = host.querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  };
  const submit = () =>
    host.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
  choose('[name=model]', 'gyro');
  choose('[name=claim]', 'orbit');
  submit();
  assert.match(
    host.querySelector('[data-model-feedback]')!.textContent!,
    /agree with the declared conditions/,
  );
  assert.match(host.textContent!, /practice, not a competence assessment/);
  choose('[name=claim]', 'missing');
  assert.equal(host.querySelector('[data-model-feedback]')!.textContent, '');
  submit();
  assert.match(
    host.querySelector('[data-model-feedback]')!.textContent!,
    /Review the required output/,
  );
  choose('[data-model-case]', 'unsupported');
  assert.equal(host.querySelector('[name=model]')!.getAttribute('value'), null);
  assert.equal(host.querySelector<HTMLSelectElement>('[name=model]')!.value, '');
  assert.equal(host.querySelector('[data-model-feedback]')!.textContent, '');
  assert.match(host.textContent!, /These notes are not graded/);
});

test('first-task links keep fuel accounting and material evidence before engineering', () => {
  assert.equal(
    PROJECT_ROUTES.find((route) => route.id === 'plant')!.simulator,
    '/tutorial-05.html#chronology',
  );
  const materials = PROJECT_ROUTES.find((route) => route.id === 'materials')!;
  assert.equal(materials.simulator, materials.lesson);
  assert.equal(materials.simulator, '/antares-materials.html#material-investigation');
  assert.match(materials.first, /assumed teaching case/);
});

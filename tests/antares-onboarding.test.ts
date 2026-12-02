import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  createOnboardingState,
  foundationAnswer,
  FOUNDATION_CHECKS,
} from '../src/antares-onboarding.js';
import { mountOnboarding } from '../src/antares-onboarding-ui.js';
test('navigation never earns checks; wrong reassessment revokes a check', () => {
  const state = createOnboardingState();
  state.select('engineering');
  state.select('materials');
  assert.deepEqual(state.snapshot(), {
    stage: 'materials',
    foundationCount: 0,
    materials: false,
    engineering: false,
  });
  state.mark('energy', true);
  assert.equal(state.snapshot().foundationCount, 1);
  state.mark('energy', false);
  assert.equal(state.snapshot().foundationCount, 0);
  for (const item of FOUNDATION_CHECKS) {
    assert.equal(foundationAnswer(item.id, item.correct).passed, true);
    assert.equal(foundationAnswer(item.id, (item.correct + 1) % 3).passed, false);
  }
  assert.throws(() => foundationAnswer('energy', NaN), RangeError);
});
test('route gives one next step and requires checked reasoning', () => {
  const dom = new JSDOM('<main></main>'),
    host = dom.window.document.querySelector('main')!,
    opened: string[] = [];
  const route = mountOnboarding(host, {
    openComponent: (id) => opened.push(id),
    openFields: () => opened.push('fields'),
    openMaterial: () => opened.push('materials'),
    openEngineering: () => opened.push('engineering'),
  });
  const click = (selector: string) => (host.querySelector(selector) as HTMLButtonElement).click();
  assert.equal(host.querySelectorAll('[data-route-stage], [data-route-component]').length, 0);
  assert.equal((host.querySelector('#onboarding-back') as HTMLButtonElement).disabled, true);
  click('#onboarding-next');
  assert.deepEqual(opened, ['drums']);
  click('#onboarding-back');
  assert.deepEqual(opened, ['drums', 'core']);
  assert.match(host.querySelector('#onboarding-earned')!.textContent!, /Foundations 0\/3/);
  click('[data-foundation-check="energy"]');
  assert.match(host.querySelector('#route-feedback-energy')!.textContent!, /Choose an answer/);
  click('input[name="route-energy"][value="0"]');
  click('[data-foundation-check="energy"]');
  assert.match(host.querySelector('#onboarding-earned')!.textContent!, /Foundations 1\/3/);
  click('input[name="route-energy"][value="1"]');
  assert.match(host.querySelector('#onboarding-earned')!.textContent!, /Foundations 0\/3/);
  for (let i = 0; i < 10; i++) click('#onboarding-next');
  assert.deepEqual(opened, [
    'drums',
    'core',
    'drums',
    'pipes',
    'exchanger',
    'cycle',
    'power',
    'shield',
    'fields',
    'materials',
    'engineering',
  ]);
  assert.match(
    host.querySelector('#onboarding-current')!.textContent!,
    /11 \/ 11.*Engineering choice/,
  );
  assert.equal((host.querySelector('#onboarding-next') as HTMLButtonElement).disabled, true);
  dom.window.document.dispatchEvent(
    new dom.window.CustomEvent('antares-learning-check', {
      detail: { id: 'materials-evidence', passed: true },
    }),
  );
  assert.match(host.querySelector('#onboarding-earned')!.textContent!, /Materials passed/);
  dom.window.document.dispatchEvent(
    new dom.window.CustomEvent('antares-learning-check', {
      detail: { id: 'engineering-decision', passed: 'yes' },
    }),
  );
  assert.match(host.querySelector('#onboarding-earned')!.textContent!, /Engineering pending/);
  route.markCheck('engineering-decision', true);
  assert.match(host.querySelector('#onboarding-earned')!.textContent!, /Engineering passed/);
  route.markCheck('materials-evidence', false);
  assert.match(host.querySelector('#onboarding-earned')!.textContent!, /Materials pending/);
  route.destroy();
  assert.equal(host.children.length, 0);
  dom.window.close();
});
test('foundation checkpoint can follow the broad content without breaking feedback', () => {
  const dom = new JSDOM('<main></main><aside></aside>'),
    doc = dom.window.document,
    host = doc.querySelector('main')!,
    checkpoint = doc.querySelector('aside')!;
  let fields = false;
  const route = mountOnboarding(
    host,
    {
      openComponent: () => {},
      openFields: () => {
        fields = true;
      },
      openMaterial: () => {},
      openEngineering: () => {},
    },
    checkpoint,
  );
  assert.equal(host.querySelector('#onboarding-foundation-checks'), null);
  assert.ok(checkpoint.querySelector('#onboarding-foundation-checks'));
  for (let i = 0; i < 7; i++) (host.querySelector('#onboarding-next') as HTMLButtonElement).click();
  assert.equal(fields, true);
  (checkpoint.querySelector('input[name="route-shield"][value="1"]') as HTMLInputElement).click();
  (checkpoint.querySelector('[data-foundation-check="shield"]') as HTMLButtonElement).click();
  assert.match(host.querySelector('#onboarding-earned')!.textContent!, /Foundations 1\/3/);
  const forward = [...checkpoint.querySelectorAll('button')].find(
    (button) => button.textContent === 'Continue to material evidence',
  )!;
  forward.click();
  assert.equal(
    host.querySelector('#onboarding-current')!.textContent!.includes('Material evidence'),
    true,
  );
  route.destroy();
  assert.equal(checkpoint.children.length, 0);
  dom.window.close();
});

test('foundation questions define terms and return to their model without earning checks', () => {
  const dom = new JSDOM('<main></main><aside></aside>'),
    doc = dom.window.document,
    opened: string[] = [];
  const route = mountOnboarding(
    doc.querySelector('main')!,
    {
      openComponent: (id) => opened.push(id),
      openFields: () => {},
      openMaterial: () => {},
      openEngineering: () => {},
    },
    doc.querySelector('aside')!,
  );
  const checkpoint = doc.querySelector('aside')!;
  assert.match(checkpoint.textContent!, /Power measures energy transfer per second/);
  assert.match(checkpoint.textContent!, /without a collision/);
  assert.match(checkpoint.textContent!, /per unit mass/);
  assert.match(
    checkpoint.textContent!,
    /next neutron population divided by the current population/,
  );
  for (const id of ['energy', 'shield', 'reactivity'])
    (checkpoint.querySelector(`[data-foundation-review="${id}"]`) as HTMLButtonElement).click();
  assert.deepEqual(opened, ['cycle', 'shield', 'drums']);
  assert.equal(doc.querySelector('#onboarding-current')!.textContent!.includes('1 / 11'), true);
  assert.match(doc.querySelector('#onboarding-earned')!.textContent!, /Foundations 0\/3/);
  route.markCheck('materials-evidence', true);
  (checkpoint.querySelector('[data-foundation-review="energy"]') as HTMLButtonElement).click();
  assert.match(doc.querySelector('#onboarding-earned')!.textContent!, /Materials passed/);
  route.destroy();
  dom.window.close();
});

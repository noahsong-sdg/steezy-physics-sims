import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { setupExperience } from '../src/experience-ui.js';

test('the native machine selector keeps its value and focus through refresh and resize', (t) => {
  const { window } = new JSDOM(readFileSync('index.html', 'utf8'), {
      url: 'https://example.org/?level=3',
    }),
    { document } = window;
  for (const [key, value] of Object.entries({
    document,
    location: window.location,
    history: window.history,
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  window.HTMLElement.prototype.scrollIntoView = () => {
    assert.fail('Navigation must not scroll its ancestors.');
  };
  const ui = setupExperience({
    selectMode() {},
    invalidate() {},
    showView() {},
    showResearch() {},
  });
  t.after(() => {
    ui.dispose();
    window.close();
  });
  const machine = document.querySelector<HTMLSelectElement>('.machine-selector')!;
  machine.focus();
  assert.equal(machine.value, '3');
  ui.refresh();
  window.dispatchEvent(new window.Event('resize'));
  assert.equal(document.activeElement, machine);
  assert.equal(machine.value, '3');
  machine.value = '1';
  machine.dispatchEvent(new window.Event('change'));
  assert.equal(document.body.dataset.level, '1');
  assert.equal(document.activeElement, machine);
  assert.equal(document.querySelectorAll('.machine-selector').length, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { setupCollectorAcceptance } from '../src/collector-acceptance-ui.js';
function dom(t: any) {
  const window = new JSDOM('<main></main>').window,
    previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: window.document });
  t.after(() => {
    window.close();
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  return window;
}
test('collector controls update accepted output and reject old unpositioned results', (t) => {
  const window = dom(t),
    root = window.document.querySelector('main')!,
    viewer = setupCollectorAcceptance(root);
  const species = [40, 84].map((massU) => ({
    massU,
    chargeState: 1,
    injected: 1,
    end: 1,
    wall: 0,
    source: 0,
    remaining: 0,
    impacts: [{ destination: 'end', position: [0.25, 0, 2] }],
  }));
  viewer.update({ config: { radius: 0.5 }, species });
  assert.match(root.textContent!, /1\/1 accepted/);
  const ranges = root.querySelectorAll('input');
  (ranges[1] as HTMLInputElement).value = '.4';
  ranges[1].dispatchEvent(new window.Event('input'));
  assert.match(root.textContent!, /0\/1 accepted/);
  assert.match(root.textContent!, /undefined \(empty collector\)/);
  assert.match(root.textContent!, /0.200 m/);
  viewer.update({
    config: { radius: 0.5 },
    species: species.map((s) => ({ ...s, impacts: s.impacts.map(({ position, ...hit }) => hit) })),
  });
  assert.equal(viewer.element.hidden, true);
  assert.equal(root.querySelector('[role="status"]')!.textContent, '');
});

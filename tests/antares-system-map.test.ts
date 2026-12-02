import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountSystemMap, SYSTEM_MAP_STAGES } from '../src/antares-system-map.js';
import type { AntaresComponentId } from '../src/antares-lessons.js';

test('system stages select real components and the experiment action uses the current selection', (t) => {
  const dom = new JSDOM('<main></main>');
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const selected: AntaresComponentId[] = [],
    opened: AntaresComponentId[] = [];
  const map = mountSystemMap(
    doc.querySelector('main')!,
    (id) => selected.push(id),
    (id) => opened.push(id),
  );
  for (const stage of SYSTEM_MAP_STAGES) {
    doc.querySelector<HTMLButtonElement>(`[data-system-stage="${stage.id}"]`)!.click();
    assert.equal(selected.at(-1), stage.id);
    assert.equal(
      doc.querySelector('[aria-pressed="true"]')!.getAttribute('data-system-stage'),
      stage.id,
    );
  }
  doc.querySelector<HTMLButtonElement>('#system-open-experiment')!.click();
  assert.deepEqual(opened, ['power']);
  map.update('pipes');
  doc.querySelector<HTMLButtonElement>('#system-open-experiment')!.click();
  assert.deepEqual(opened, ['power', 'pipes']);
  assert.match(
    doc.querySelector('#system-boundary')!.textContent!,
    /Sodium and nitrogen do not mix/,
  );
  map.update('drums');
  assert.match(doc.querySelector('#system-stage-title')!.textContent!, /neutron/);
  assert.equal(doc.querySelector('[data-system-stage][aria-pressed="true"]'), null);
});

test('the map retains a closed gas return, separate recuperator passages, and work and heat branches', (t) => {
  const dom = new JSDOM('<main></main>');
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const map = mountSystemMap(doc.querySelector('main')!, () => {});
  map.update('cycle');
  for (const name of [
    'return',
    'gas-in',
    'gas-hot',
    'gas-return',
    'gas-cold',
    'work',
    'reject',
    'recovery',
  ])
    assert.ok(doc.querySelector(`[data-system-route="${name}"].is-active`), name);
  assert.equal(doc.querySelectorAll('[data-system-route="source"][marker-end]').length, 2);
  assert.ok(doc.querySelector('[data-system-region="cold"]'));
  assert.ok(doc.querySelector('[data-system-region="hot"]'));
  assert.match(
    doc.querySelector('#system-choice')!.textContent!,
    /first stream is hotter.*do not mix/,
  );
  map.update('power');
  assert.ok(doc.querySelector('[data-system-route="auxiliary"].is-active'));
  assert.ok(doc.querySelector('[data-system-route="loss"].is-active'));
  assert.match(
    doc.querySelector('#system-boundary')!.textContent!,
    /Net electricity.*after plant use/,
  );
  assert.match(doc.body.textContent!, /No cycle efficiency.*net plant output is calculated/);
  assert.match(doc.body.textContent!, /not startup instructions/);
  assert.equal(doc.querySelectorAll('input,output,[data-system-result]').length, 0);
  assert.equal(doc.querySelector<HTMLButtonElement>('#system-open-experiment')!.hidden, true);
  assert.ok(doc.querySelector('.system-map-graphic[tabindex="0"]'));
});

test('the reactor heat route does not pass through unrelated equipment', (t) => {
  const dom = new JSDOM('<main></main>');
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  mountSystemMap(doc.querySelector('main')!, () => {});
  const unrelated = [...doc.querySelectorAll<SVGRectElement>('[data-system-region] rect')].filter(
    (rect) =>
      !['core', 'pipes', 'heater'].includes(
        rect.parentElement!.getAttribute('data-system-region')!,
      ),
  );
  for (const route of doc.querySelectorAll('[data-system-route="source"]')) {
    let x = 0,
      y = 0;
    for (const command of route.getAttribute('d')!.matchAll(/([MHV])([\d .,]+)/g)) {
      const values = command[2].trim().split(/[ ,]+/).map(Number);
      if (command[1] === 'M') {
        [x, y] = values;
        continue;
      }
      const nextX = command[1] === 'H' ? values[0] : x,
        nextY = command[1] === 'V' ? values[0] : y;
      for (const rect of unrelated) {
        const left = Number(rect.getAttribute('x')),
          top = Number(rect.getAttribute('y'));
        const right = left + Number(rect.getAttribute('width')),
          bottom = top + Number(rect.getAttribute('height'));
        const crosses =
          command[1] === 'H'
            ? y > top && y < bottom && Math.max(x, nextX) > left && Math.min(x, nextX) < right
            : x > left && x < right && Math.max(y, nextY) > top && Math.min(y, nextY) < bottom;
        assert.equal(
          crosses,
          false,
          `Heat route crosses ${rect.parentElement!.getAttribute('data-system-region')}`,
        );
      }
      x = nextX;
      y = nextY;
    }
  }
});

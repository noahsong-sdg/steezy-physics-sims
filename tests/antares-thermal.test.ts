import test from 'node:test';
import assert from 'node:assert/strict';
import { thermalCase, thermalRange, THERMAL_TARGETS } from '../src/antares-thermal.js';
import { JSDOM } from 'jsdom';
import { mountThermalLesson } from '../src/antares-thermal-ui.js';
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, `${a} differs from ${b}`);
test('slab calculation recovers independent numeric values and temperature limit', () => {
  const r = thermalCase(50, 800);
  close(r.dropK, 100);
  close(r.fuelK, 900);
  close(r.marginK, 200);
  close(r.workBoundW, 31_250);
  close(r.rejectedMinimumW, 18_750);
  close(thermalCase(50, 1000).marginK, 0);
  assert.ok(thermalCase(50, 1100).marginK < 0);
});
test('temperature trades work against margin; conductivity affects only the slab', () => {
  const low = thermalCase(20, 700),
    hot = thermalCase(20, 900),
    conductive = thermalCase(40, 700);
  assert.ok(hot.workBoundW > low.workBoundW);
  close(hot.marginK - low.marginK, -200);
  close(conductive.dropK, low.dropK / 2);
  close(conductive.workBoundW, low.workBoundW);
  close(conductive.rejectedMinimumW, low.rejectedMinimumW);
});
test('every domain corner conserves energy and respects heat-engine bounds', () => {
  for (const k of [10, 100])
    for (const hot of [500, 1100]) {
      const r = thermalCase(k, hot);
      close(r.workBoundW + r.rejectedMinimumW, 50_000);
      assert.ok(r.workBoundW > 0 && r.workBoundW < 50_000);
      assert.ok(r.rejectedMinimumW > 0);
    }
  for (const k of [NaN, Infinity, 9, 101]) assert.throws(() => thermalCase(k, 800), RangeError);
  for (const hot of [NaN, Infinity, 499, 1101])
    assert.throws(() => thermalCase(50, hot), RangeError);
});
test('lesson controls update the energy path and explain both learning questions', () => {
  const dom = new JSDOM('<main></main>'),
    previous = globalThis.document;
  globalThis.document = dom.window.document;
  try {
    const host = document.querySelector('main')!;
    mountThermalLesson(host);
    const hot = host.querySelector<HTMLInputElement>('#thermal-hot')!;
    hot.value = '1100';
    hot.dispatchEvent(new dom.window.Event('input'));
    assert.match(
      host.querySelector('#thermal-result')!.textContent!,
      /illustrative limit exceeded/,
    );
    assert.match(host.querySelector('#thermal-fuel-svg')!.textContent!, /1200/);
    for (const [id, value, feedback] of [
      ['thermal-predict', 'both', 'thermal-feedback'],
      ['thermal-transfer', 'drop', 'thermal-transfer-feedback'],
    ]) {
      const select = host.querySelector<HTMLSelectElement>(`#${id}`)!;
      select.value = value;
      select.dispatchEvent(new dom.window.Event('change'));
      assert.match(host.querySelector(`#${feedback}`)!.textContent!, /Correct/);
    }
  } finally {
    globalThis.document = previous;
    dom.window.close();
  }
});

test('assumed range evaluates independent endpoints without changing the engine bound', () => {
  const r = thermalRange(50, 800, 20);
  close(r.lowK, 40);
  close(r.highK, 60);
  close(r.worst.marginK, 175);
  close(r.best.marginK, 216 + 2 / 3);
  close(r.worst.workBoundW, 31_250);
  close(r.best.workBoundW, 31_250);
  assert.ok(r.marginPass && r.boundPass);
  const point = thermalRange(50, 800, 0);
  assert.deepEqual(point.worst, point.nominal);
  assert.deepEqual(point.best, point.nominal);
});
test('range screen rejects a nominally passing margin and separates the work-bound target', () => {
  const a = thermalRange(40, 850, 25),
    b = thermalRange(40, 800, 25);
  close(a.nominal.marginK, 125);
  close(a.worst.marginK, 250 / 3);
  close(b.worst.marginK, 400 / 3);
  assert.ok(a.nominal.marginK >= THERMAL_TARGETS.marginK);
  assert.equal(a.marginPass, false);
  assert.ok(b.marginPass && b.boundPass);
  assert.equal(thermalRange(50, 500, 20).boundPass, false);
  close(a.nominal.workBoundW, 50_000 * (1 - 300 / 850));
  close(b.nominal.workBoundW, 31_250);
});
test('range endpoints can exceed the center control domain without clamping', () => {
  const low = thermalRange(10, 1100, 30),
    high = thermalRange(100, 500, 30);
  close(low.lowK, 7);
  close(low.worst.dropK, 5000 / 7);
  close(high.highK, 130);
  close(high.best.dropK, 500 / 13);
  for (const spread of [NaN, Infinity, -1, 31])
    assert.throws(() => thermalRange(50, 800, spread), RangeError);
  assert.throws(() => thermalRange(9, 800, 20), RangeError);
  assert.throws(() => thermalRange(50, 1101, 20), RangeError);
});
test('engineering case comparison preserves controls and fixed-answer practice does not earn a check', () => {
  const dom = new JSDOM('<main></main>'),
    previous = globalThis.document;
  globalThis.document = dom.window.document;
  try {
    const host = document.querySelector('main')!;
    mountThermalLesson(host);
    const checks: unknown[] = [];
    document.addEventListener('antares-learning-check', (event) =>
      checks.push((event as CustomEvent).detail),
    );
    assert.match(host.querySelector('#thermal-range-result')!.textContent!, /40.0–60.0/);
    assert.equal(
      host.querySelector<HTMLAnchorElement>('.engineering-decision a[href="#transport-lesson"]')!
        .textContent,
      'Review the material evidence',
    );
    host.querySelector<HTMLButtonElement>('#thermal-keep')!.click();
    const hot = host.querySelector<HTMLInputElement>('#thermal-hot')!;
    hot.value = '900';
    hot.dispatchEvent(new dom.window.Event('input'));
    assert.match(
      host.querySelector('#thermal-case-comparison')!.textContent!,
      /2.08 kW. Minimum material margin -100.0 K/,
    );
    assert.equal(checks.length, 0);
    const decision = host.querySelector<HTMLSelectElement>('#thermal-decision')!;
    for (const value of ['guarantee', 'b', '']) {
      decision.value = value;
      decision.dispatchEvent(new dom.window.Event('change'));
    }
    assert.deepEqual(checks, []);
    assert.match(
      host.querySelector('#thermal-decision-feedback')!.textContent!,
      /Complete the calculated decision/,
    );
    host.querySelector<HTMLButtonElement>('#thermal-clear')!.click();
    assert.equal(host.querySelector('#thermal-kept')!.textContent, 'No engineering case kept.');
  } finally {
    globalThis.document = previous;
    dom.window.close();
  }
});

test('all assumed range corners conserve energy and order margins', () => {
  for (const k of [10, 100])
    for (const hot of [500, 1100])
      for (const spread of [0, 30]) {
        const r = thermalRange(k, hot, spread);
        assert.ok(r.worst.marginK <= r.nominal.marginK && r.nominal.marginK <= r.best.marginK);
        for (const endpoint of [r.worst, r.best]) {
          close(endpoint.workBoundW + endpoint.rejectedMinimumW, 50_000);
          assert.ok(endpoint.marginK >= -750 && endpoint.marginK <= 600);
        }
      }
});

test('candidate controls reproduce the stated cases without earning a decision check or keeping a stale match', () => {
  const dom = new JSDOM('<main></main>'),
    previous = globalThis.document;
  globalThis.document = dom.window.document;
  try {
    const host = document.querySelector('main')!;
    mountThermalLesson(host);
    const checks: unknown[] = [];
    document.addEventListener('antares-learning-check', (event) =>
      checks.push((event as CustomEvent).detail),
    );
    const a = host.querySelector<HTMLButtonElement>('[data-thermal-candidate="a"]')!,
      b = host.querySelector<HTMLButtonElement>('[data-thermal-candidate="b"]')!;
    const status = host.querySelector('#thermal-candidate-status')!;
    a.click();
    assert.equal(host.querySelector<HTMLInputElement>('#thermal-k')!.value, '40');
    assert.equal(host.querySelector<HTMLInputElement>('#thermal-hot')!.value, '850');
    assert.equal(host.querySelector<HTMLInputElement>('#thermal-spread')!.value, '25');
    assert.equal(a.getAttribute('aria-pressed'), 'true');
    assert.equal(b.getAttribute('aria-pressed'), 'false');
    assert.match(status.textContent!, /candidate A.*32.35 kW.*83.3 K.*margin target fails/);
    host.querySelector<HTMLButtonElement>('#thermal-keep')!.click();
    b.click();
    assert.equal(a.getAttribute('aria-pressed'), 'false');
    assert.equal(b.getAttribute('aria-pressed'), 'true');
    assert.match(status.textContent!, /candidate B.*31.25 kW.*133.3 K.*Both model targets pass/);
    assert.match(
      host.querySelector('#thermal-case-comparison')!.textContent!,
      /work bound decreases.*minimum margin increases/,
    );
    const spread = host.querySelector<HTMLInputElement>('#thermal-spread')!;
    spread.value = '20';
    spread.dispatchEvent(new dom.window.Event('input'));
    assert.equal(b.getAttribute('aria-pressed'), 'false');
    assert.match(status.textContent!, /control values are different from both candidates/);
    assert.equal(checks.length, 0);
  } finally {
    globalThis.document = previous;
    dom.window.close();
  }
});

test('heat-path stages connect live equations, visible regions and explicit control experiments without credit', () => {
  const dom = new JSDOM('<main></main>'),
    previous = globalThis.document;
  globalThis.document = dom.window.document;
  try {
    const host = document.querySelector('main')!;
    mountThermalLesson(host);
    const checks: unknown[] = [];
    document.addEventListener('antares-learning-check', (event) =>
      checks.push((event as CustomEvent).detail),
    );
    const get = (id: string) => host.querySelector<HTMLElement>(`#${id}`)!;
    assert.match(get('thermal-process-reading').textContent!, /R = 0.00200 K\/W.*100.0 K.*900.0 K/);
    assert.equal(host.querySelectorAll('[data-thermal-region="slab"].is-process-active').length, 2);
    host.querySelector<HTMLButtonElement>('[data-thermal-process="1"]')!.click();
    assert.equal(host.querySelector<HTMLInputElement>('#thermal-hot')!.value, '800');
    assert.match(get('thermal-process-reading').textContent!, /62.5%.*31.25 kW.*18.75 kW/);
    assert.equal(
      host.querySelector('[data-thermal-region="slab"]')!.classList.contains('is-process-active'),
      false,
    );
    assert.equal(
      host.querySelector('[data-thermal-region="engine"]')!.classList.contains('is-process-active'),
      true,
    );
    get('thermal-process-experiment').click();
    assert.equal(host.querySelector<HTMLInputElement>('#thermal-hot')!.value, '900');
    assert.match(get('thermal-process-reading').textContent!, /900 K.*66.7%.*33.33 kW.*16.67 kW/);
    host.querySelector<HTMLButtonElement>('[data-thermal-process="2"]')!.click();
    assert.match(
      get('thermal-process-reading').textContent!,
      /Center-value margin is 100.0 K.*minimum margin is 75.0 K/,
    );
    get('thermal-process-experiment').click();
    assert.match(get('thermal-process-reading').textContent!, /minimum margin is 83.3 K/);
    assert.equal(
      host.querySelector('[data-thermal-candidate="a"]')!.getAttribute('aria-pressed'),
      'true',
    );
    host.querySelector<HTMLButtonElement>('[data-thermal-process="0"]')!.click();
    get('thermal-process-experiment').click();
    assert.equal(host.querySelector<HTMLInputElement>('#thermal-k')!.value, '25');
    assert.match(
      get('thermal-process-reading').textContent!,
      /R = 0.00400 K\/W.*200.0 K.*1050.0 K/,
    );
    assert.equal(checks.length, 0);
  } finally {
    globalThis.document = previous;
    dom.window.close();
  }
});

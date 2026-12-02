import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { runFrameAtTime } from '../src/run-playback.js';
import { setupCoupledTarget } from '../src/coupled-target-ui.js';
import { simulateCoupledTarget } from '../src/coupled-target.js';
import { simulateFusionBeam, DEFAULT_FUSION_BEAM } from '../src/fusion-reactor.js';

test('playback holds solved states and switches exactly at beam shutdown', () => {
  const times = [0, 0.5, 1, 1.1, 2];
  assert.equal(runFrameAtTime(times, 0.999), 1);
  assert.equal(runFrameAtTime(times, 1), 2);
  assert.equal(runFrameAtTime(times, -1), 0);
  assert.equal(runFrameAtTime(times, 99), 4);
  assert.throws(() => runFrameAtTime([], 1));
  assert.throws(() => runFrameAtTime(times, NaN));
});

test('run playback advances actual snapshots without recalculation and cancels stale motion', async (t) => {
  const dom = new JSDOM('<div id="target"></div>', { pretendToBeVisual: true });
  const old = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'document', old);
    else Reflect.deleteProperty(globalThis, 'document');
    dom.window.close();
  });
  const frames = new Map<number, FrameRequestCallback>();
  let next = 0,
    requests = 0;
  dom.window.requestAnimationFrame = (fn) => {
    frames.set(++next, fn);
    return next;
  };
  dom.window.cancelAnimationFrame = (id) => {
    frames.delete(id);
  };
  const updates: any[] = [],
    doc = dom.window.document;
  const ui = setupCoupledTarget(doc.getElementById('target')!, {
    onUpdate: (value) => updates.push(value),
    request: async (record) => {
      requests++;
      return simulateCoupledTarget(record.beam, record.config);
    },
  });
  const source = simulateFusionBeam({
    ...DEFAULT_FUSION_BEAM,
    stoppingModel: 'geant4-bragg',
    materialColumnM2: 1e22,
    exposureS: 0.1,
  });
  ui.update(source);
  await new Promise((resolve) => setTimeout(resolve, 350));
  const play = doc.querySelector<HTMLButtonElement>('[aria-label="Play calculated run"]')!;
  const rewind = doc.querySelector<HTMLButtonElement>('[aria-label="Rewind calculated run"]')!;
  const animation = Array.from(doc.querySelectorAll('button')).find(
    (button) => button.textContent === 'Export animation data',
  )!;
  assert.equal(animation.disabled, false);
  assert.equal(play.disabled, false);
  play.click();
  const advance = (now: number) => {
    const [id, fn] = frames.entries().next().value!;
    frames.delete(id);
    fn(now);
  };
  advance(0);
  advance(1000);
  assert.ok(updates.at(-1).state.timeS > 0.1);
  assert.equal(updates.at(-1).state.beamOn, false);
  assert.equal(requests, 1, 'playback must not solve the model again');
  const timeline = doc.getElementById('coupled-time') as HTMLInputElement;
  timeline.value = '0';
  timeline.dispatchEvent(new dom.window.Event('input'));
  assert.equal(frames.size, 0);
  play.click();
  advance(2000);
  advance(20000);
  assert.equal(frames.size, 0);
  assert.equal(play.getAttribute('aria-pressed'), 'false');
  assert.equal(updates.at(-1).state.timeS, ui.result!.history.at(-1)!.timeS);
  rewind.click();
  assert.equal(updates.at(-1).state.timeS, 0);
  play.click();
  ui.setActive(false);
  assert.equal(frames.size, 0);
  ui.setActive(true);
  play.click();
  ui.update(source);
  assert.equal(frames.size, 0);
  assert.equal(play.disabled, true);
  assert.equal(animation.disabled, true);
  ui.setActive(false);
});

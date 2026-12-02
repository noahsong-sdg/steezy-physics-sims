import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountLaurelin } from '../src/laurelin-workbench.js';
import { buildLaurelinAssembly, LAURELIN_COMPONENTS } from '../src/laurelin-scene.js';
import { simulateLaurelin, LAURELIN_DEFAULTS } from '../src/laurelin-physics.js';
function fixture(t: any) {
  const { window } = new JSDOM(readFileSync('laurelin.html', 'utf8'), {
      url: 'https://example.com/laurelin.html',
    }),
    { document } = window;
  let inspect: (id: string) => void,
    state: any,
    home = 0,
    draws = 0;
  const frames: ((time: number) => void)[] = [];
  const app = mountLaurelin({
    document,
    modelSource: '/assets/model.md',
    requestFrame: (f: any) => {
      frames.push(f);
    },
    createScene: (_canvas: any, onInspect: any) => {
      inspect = onInspect;
      return {
        update: (s: any) => {
          state = s;
          draws++;
        },
        home: () => home++,
      };
    },
  });
  const node = (id: string) => document.getElementById(id) as any;
  const click = (id: string) => node(id).click();
  const slide = (id: string, value: number) => {
    node(id).value = String(value);
    node(id).dispatchEvent(new window.Event('input'));
  };
  t.after(() => window.close());
  return {
    document,
    node,
    click,
    slide,
    app,
    inspect: (id: string) => inspect(id),
    tick: (time: number) => frames.shift()?.(time),
    queued: () => frames.length,
    draws: () => draws,
    state: () => state,
    homes: () => home,
  };
}
test('every parameter is wired to the live model; reset restores state and finite plots', (t) => {
  const f = fixture(t),
    baseline = f.app.result;
  const sliders = [...f.document.querySelectorAll<HTMLInputElement>('#sliders input')];
  assert.equal(sliders.length, 10);
  for (const input of sliders) {
    const key = input.id.replace('parameter-', '');
    f.slide(input.id, Number(input.max));
    assert.notEqual(f.app.result.config[key], baseline.config[key], `${key} disconnected`);
    assert.doesNotMatch(f.node('charts').innerHTML, /NaN|Infinity/);
    f.click('reset');
    assert.deepEqual(f.app.result, baseline);
  }
  assert.equal(f.node('model-source').getAttribute('href'), '/assets/model.md');
  assert.match(f.node('charts').textContent, /8\.00e\+22 m⁻³/);
  assert.match(f.node('charts').textContent, /1\.90e\+18 s⁻¹/);
});
test('timeline, plot cursors and rendered state use the same physical sample', (t) => {
  const f = fixture(t);
  f.slide('timeline', 0.56);
  const expected = f.app.result.samples[280];
  assert.equal(f.state(), expected);
  assert.equal(f.node('phase').textContent, 'Hold');
  assert.equal(f.node('temperature').textContent, expected.temperatureKeV.toFixed(2));
  for (const line of f.document.querySelectorAll('.plot-cursor'))
    assert.equal(line.getAttribute('x1'), '170');
  f.click('play');
  f.tick(1000);
  f.tick(3000);
  assert.ok(Math.abs(f.app.fraction - 0.76) < 1e-12);
  f.slide('timeline', 0.12);
  f.tick(5000);
  assert.equal(f.app.fraction, 0.12);
  f.click('restart');
  assert.equal(f.app.fraction, 0);
  assert.equal(f.node('play').textContent, 'Play');
  f.click('home');
  assert.equal(f.homes(), 1);
});
test('paused playback draws only on demand and restart never creates duplicate frame queues', (t) => {
  const f = fixture(t);
  assert.equal(f.queued(), 0);
  assert.equal(f.draws(), 1);
  f.slide('timeline', 0.2);
  assert.equal(f.draws(), 2);
  assert.equal(f.queued(), 0);
  f.slide('parameter-temperatureKeV', 2);
  assert.equal(f.draws(), 3);
  assert.equal(f.queued(), 0);
  f.click('play');
  assert.equal(f.queued(), 1);
  f.tick(100);
  assert.equal(f.queued(), 1);
  assert.equal(f.draws(), 4);
  f.click('play');
  const pausedDraws = f.draws();
  f.tick(200);
  assert.equal(f.queued(), 0);
  assert.equal(f.draws(), pausedDraws);
  f.click('play');
  assert.equal(f.queued(), 1);
  f.click('restart');
  assert.equal(f.queued(), 1);
  assert.equal(f.app.fraction, 0);
  f.click('play');
  assert.equal(f.queued(), 1, 'The queued callback serves resumed playback.');
  f.tick(300);
  assert.equal(f.queued(), 1);
  f.slide('timeline', 0.8);
  const scrubbedDraws = f.draws();
  f.tick(400);
  assert.equal(f.queued(), 0);
  assert.equal(f.draws(), scrubbedDraws);
  f.click('play');
  f.tick(500);
  f.tick(2500);
  assert.equal(f.app.fraction, 1);
  assert.equal(f.queued(), 0);
});
test('full-pulse plot maxima are explicitly labeled and stay distinct from the selected state', (t) => {
  const f = fixture(t),
    captions = [...f.document.querySelectorAll('figcaption')].map((c) => c.textContent);
  assert.equal(captions.length, 3);
  for (const caption of captions) assert.match(caption!, /Peak /);
  assert.match(captions[0]!, /Peak 3\.68 keV/);
  assert.equal(f.node('temperature').textContent, '1.00');
  f.slide('timeline', 0.4);
  assert.equal(f.node('temperature').textContent, '1.56');
  assert.deepEqual(
    [...f.document.querySelectorAll('figcaption')].map((c) => c.textContent),
    captions,
  );
});
test('parameters and plots remain paired while detail panels stay separate', (t) => {
  const f = fixture(t),
    buttons = [...f.document.querySelectorAll<HTMLButtonElement>('[data-panel]')];
  assert.equal(f.node('controls').hidden, true);
  assert.equal(buttons[0].getAttribute('aria-expanded'), 'false');
  assert.equal(
    [...f.document.querySelectorAll<HTMLElement>('.panel')].filter((p) => !p.hidden).length,
    0,
  );
  for (const button of buttons) {
    button.click();
    assert.equal(f.node(button.dataset.panel!).hidden, false);
    assert.equal(
      [...f.document.querySelectorAll<HTMLElement>('.panel')].filter((p) => !p.hidden).length,
      button.dataset.panel === 'model' ? 1 : 2,
    );
    if (button.dataset.panel !== 'model') {
      assert.equal(f.node('controls').hidden, false);
      assert.equal(f.node('plots').hidden, false);
    }
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    button.click();
    assert.equal(f.node(button.dataset.panel!).hidden, true);
    assert.equal(button.getAttribute('aria-expanded'), 'false');
  }
  for (const [id, [name, , material]] of Object.entries(LAURELIN_COMPONENTS)) {
    f.inspect(id);
    assert.equal(f.node('inspector').hidden, false);
    assert.equal(f.node('component-name').textContent, name);
    assert.equal(f.node('component-material').textContent, material);
  }
  const select = f.node('component-select');
  for (const [id, [name]] of Object.entries(LAURELIN_COMPONENTS)) {
    buttons.find((b) => b.dataset.panel === 'model')!.click();
    assert.equal(f.node('model').hidden, false);
    select.value = id;
    select.dispatchEvent(new f.document.defaultView!.Event('change'));
    assert.equal(f.node('inspector').hidden, false);
    assert.equal(f.node('component-name').textContent, name);
    assert.equal(f.document.activeElement, f.node('inspector').querySelector('button'));
  }
  assert.match(
    f.node('model').textContent,
    /Translation shows pulse phases, not a calculated path/,
  );
  assert.match(f.node('ledger').textContent, /Nonfusion net/);
  assert.match(f.node('validity').textContent, /model does not calculate fusion electricity/);
});
test('compression geometry, phase visibility, picking targets and finite field contours follow the pulse', () => {
  const model = buildLaurelinAssembly(),
    r = simulateLaurelin();
  for (const id of Object.keys(LAURELIN_COMPONENTS))
    assert.ok(
      model.picks.some((p) => p.userData.component === id),
      `unselectable ${id}`,
    );
  model.update(r.samples[0], LAURELIN_DEFAULTS);
  assert.equal(model.merged.group.visible, false);
  assert.equal(model.pair[0].group.visible, true);
  assert.ok(
    Math.abs(
      model.merged.body.scale.x / (2 * model.merged.body.scale.z) -
        LAURELIN_DEFAULTS.radiusM / LAURELIN_DEFAULTS.lengthM,
    ) < 1e-12,
  );
  const peak = r.samples[280];
  model.update(peak, LAURELIN_DEFAULTS);
  assert.equal(model.merged.group.visible, true);
  assert.equal(model.pair[0].group.visible, false);
  assert.ok(Math.abs(model.merged.group.scale.x - 1 / Math.sqrt(8)) < 1e-12);
  assert.equal(model.merged.group.scale.z, 1);
  model.update(r.samples.at(-1), LAURELIN_DEFAULTS);
  assert.equal(model.merged.group.scale.x, 1);
  const resized = simulateLaurelin({ radiusM: 0.44, lengthM: 2.8 });
  model.update(resized.samples[0], resized.config);
  assert.ok(
    Math.abs(model.merged.body.scale.x * model.merged.group.scale.x - model.unitsPerM * 0.44) <
      1e-12,
  );
  assert.ok(
    Math.abs(2 * model.merged.body.scale.z * model.merged.group.scale.z - model.unitsPerM * 2.8) <
      1e-12,
  );
  model.assembly.traverse((o: any) => {
    if (o.geometry) {
      const a = o.geometry.getAttribute('position');
      assert.ok(Array.from(a.array).every(Number.isFinite));
      o.geometry.dispose();
    }
    if (o.material) o.material.dispose();
  });
});

test('thermal and electrical accounts expose existing balance terms without fusion credit', (t) => {
  const f = fixture(t),
    r = f.app.result;
  for (const text of [
    'Initial thermal energy',
    'Merge heating',
    'Compression work in',
    'Expansion work out',
    'Confinement loss',
    'Remaining thermal energy',
    'Thermal balance residual',
    'Driver conversion loss',
    'Unrecovered expansion work',
  ])
    assert.ok(f.node('ledger').textContent.includes(text));
  assert.ok(
    Math.abs(r.initialJ + r.mergeJ + r.compressionJ - r.expansionJ - r.lossJ - r.remainingJ) < 1e-7,
  );
  assert.match(f.node('validity').textContent, /Burn fraction:/);
  assert.match(f.node('validity').textContent, /Electrical fusion recovery remains unsolved/);
  assert.match(f.node('control-response').textContent, /Peak 3.68 keV/);
  f.slide('parameter-compression', 12);
  assert.doesNotMatch(f.node('control-response').textContent, /Peak 3.68 keV/);
});
test('pulse exercises require predictions and apply the declared cases to actual controls', (t) => {
  const f = fixture(t);
  f.click('pulse-compare');
  assert.match(f.node('pulse-feedback').textContent, /Choose a prediction first/);
  f.node('pulse-prediction').value = 'fall';
  f.click('pulse-compare');
  assert.match(f.node('pulse-feedback').textContent, /Prediction differs/);
  f.node('pulse-prediction').value = 'rise';
  f.node('pulse-prediction').dispatchEvent(new f.document.defaultView!.Event('change'));
  assert.equal(f.node('pulse-case-actions').hidden, true);
  assert.match(f.node('pulse-feedback').textContent, /Prediction changed/);
  f.click('pulse-compare');
  f.click('pulse-case-b');
  assert.equal(f.app.result.config.compression, 10);
  assert.equal(f.node('controls').hidden, false);
  assert.equal(f.node('plots').hidden, false);
  f.click('pulse-new-case');
  assert.equal(f.node('pulse-case-actions').hidden, true);
  assert.equal(f.node('pulse-prediction').value, '');
  f.node('pulse-prediction').value = 'rise';
  f.click('pulse-compare');
  f.click('pulse-case-a');
  assert.equal(f.app.result.config.compression, 6);
  const button = f.document.querySelector<HTMLButtonElement>('[data-pulse-component="power"]')!;
  button.click();
  assert.equal(f.document.activeElement, f.node('parameter-driverEfficiency'));
  assert.match(f.node('pulse-component-reading').textContent, /current and voltage/);
});
test('altered signed energy cases revoke previous feedback and reverse the net sign', (t) => {
  const f = fixture(t);
  f.click('pulse-account-check');
  assert.match(f.node('pulse-account-feedback').textContent, /Enter a signed energy/);
  f.node('pulse-account-answer').value = '-30';
  f.click('pulse-account-check');
  assert.match(f.node('pulse-account-feedback').textContent, /Balance agrees/);
  f.click('pulse-account-new');
  assert.equal(f.node('pulse-account-answer').value, '');
  f.node('pulse-account-answer').value = '-30';
  f.click('pulse-account-check');
  assert.match(f.node('pulse-account-feedback').textContent, /does not agree/);
  f.node('pulse-account-answer').value = '10';
  f.click('pulse-account-check');
  assert.match(f.node('pulse-account-feedback').textContent, /Balance agrees/);
  assert.match(f.node('pulse-account-feedback').textContent, /not a feasible result/);
  f.slide('pulse-account-answer', 11);
  assert.match(f.node('pulse-account-feedback').textContent, /Answer changed/);
});

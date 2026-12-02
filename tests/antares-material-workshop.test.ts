import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import {
  mountMaterialWorkshop,
  mountThermalPractice,
  qualificationChoice,
  thermalPracticeResult,
  MATERIAL_REFINEMENT,
} from '../src/antares-material-workshop.js';
import { vacancyCellReading } from '../src/antares-vacancies-ui.js';
import { readVacancies } from '../src/antares-vacancies.js';

test('qualification uses specimen and temperature rather than largest conductivity or local MD screens', () => {
  assert.ok(qualificationChoice(900, 'coupon', 'conditions'));
  assert.ok(qualificationChoice(1200, 'none', 'outside'));
  for (const [temperature, record, reason] of [
    [900, 'md', 'screens'],
    [900, 'room', 'largest'],
    [1200, 'coupon', 'conditions'],
    [NaN, 'none', 'outside'],
  ] as const)
    assert.equal(qualificationChoice(temperature, record, reason), false);
});
test('altered thermal case reverses selection when a mandatory containment requirement fails', () => {
  const first = thermalPracticeResult(0),
    second = thermalPracticeResult(1);
  assert.equal(first.choice, 'b');
  assert.equal(first.reason, 'margin');
  assert.ok(Math.abs(first.a.margin - 83.3333333) < 1e-5);
  assert.equal(second.choice, 'a');
  assert.equal(second.reason, 'containment');
  assert.ok(second.b.margin > second.a.margin);
  assert.ok(second.b.work > second.a.work);
  assert.equal(second.b.pass, false);
  assert.throws(() => thermalPracticeResult(2), RangeError);
});
test('numeric decision needs computed values, revokes changed answers, and rejects stale answers after a case change', () => {
  const dom = new JSDOM('<main></main>'),
    doc = dom.window.document,
    events: { passed: boolean }[] = [];
  mountThermalPractice(doc.querySelector('main')!);
  doc.addEventListener('antares-learning-check', (e) => events.push((e as CustomEvent).detail));
  const set = (id: string, value: string) => {
    const el = doc.querySelector<HTMLInputElement>(`#${id}`)!;
    el.value = value;
    el.dispatchEvent(new dom.window.Event('input'));
  };
  set('thermal-practice-choice', 'b');
  set('thermal-practice-reason', 'margin');
  doc.querySelector<HTMLButtonElement>('#thermal-practice-check')!.click();
  assert.equal(events.at(-1)!.passed, false);
  set('thermal-practice-margin', '83.3');
  set('thermal-practice-work', '32.35');
  doc.querySelector<HTMLButtonElement>('#thermal-practice-check')!.click();
  assert.equal(events.at(-1)!.passed, true);
  set('thermal-practice-work', '32.3');
  assert.equal(events.at(-1)!.passed, false);
  const select = doc.querySelector<HTMLSelectElement>('#thermal-practice-case')!;
  select.value = '1';
  select.dispatchEvent(new dom.window.Event('change'));
  assert.equal(events.at(-1)!.passed, false);
  assert.equal(doc.querySelector<HTMLInputElement>('#thermal-practice-margin')!.value, '');
  set('thermal-practice-margin', '133.3');
  set('thermal-practice-work', '31.25');
  set('thermal-practice-choice', 'a');
  set('thermal-practice-reason', 'containment');
  doc.querySelector<HTMLButtonElement>('#thermal-practice-check')!.click();
  assert.equal(events.at(-1)!.passed, true);
  dom.window.close();
});
test('workshop connects forces, evidence choice, numeric tolerance, and a reproducible recipe', () => {
  const dom = new JSDOM('<main></main>'),
    doc = dom.window.document;
  mountMaterialWorkshop(doc.querySelector('main')!);
  const set = (id: string, value: string) => {
    const el = doc.querySelector<HTMLInputElement>(`#${id}`)!;
    el.value = value;
    el.dispatchEvent(new dom.window.Event('input'));
  };
  set('material-displacement', '-0.5');
  assert.match(doc.querySelector('#material-force-reading')!.textContent!, /Force 0.5/);
  set('material-refinement-change', '0.593');
  set('material-refinement-verdict', 'pass');
  set('material-sampling-unit', 'one');
  doc.querySelector<HTMLButtonElement>('#material-check-numerics')!.click();
  assert.match(
    doc.querySelector('#material-numerical-feedback')!.textContent!,
    /reasoning is consistent/,
  );
  set('material-refinement-change', '0');
  assert.match(doc.querySelector('#material-numerical-feedback')!.textContent!, /Answer changed/);
  set('material-qualified-record', 'coupon');
  set('material-qualified-reason', 'conditions');
  doc.querySelector<HTMLButtonElement>('#material-qualify')!.click();
  assert.match(
    doc.querySelector('#material-qualification-feedback')!.textContent!,
    /choice is consistent/,
  );
  const recipe = doc
    .querySelector<HTMLAnchorElement>('a[href="/data/antares-sic-run-recipe.txt"]')!
    .getAttribute('href')!;
  assert.match(
    readFileSync(new URL(`../web-assets${recipe}`, import.meta.url), 'utf8'),
    /400000-step measurement lasts 30 ps/,
  );
  dom.window.close();
});
test('static vacancy dimensions and matched volume ratios come from each recorded configuration', () => {
  const data = readVacancies(
    JSON.parse(
      readFileSync(
        new URL('../web-assets/data/antares-sic-vacancies.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  for (const r of data.structures)
    for (const state of ['perfect', 'initial', 'relaxed'] as const) {
      const s = r[state],
        text = vacancyCellReading(s, r.perfect),
        volume = (b: number[][]) => b.reduce((v, p) => v * (p[1] - p[0]), 1);
      for (const b of s.boundsA) assert.ok(text.includes((b[1] - b[0]).toFixed(6)));
      assert.ok(text.includes((volume(s.boundsA) / volume(r.perfect.boundsA)).toFixed(9)));
    }
});

test('refinement exercise uses two recorded equal-duration trajectories with the same prepared state', () => {
  const read = (name: string) =>
    JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8'))
      .summary;
  const a = read('antares-sic-prepared-0075.json'),
    b = read('antares-sic-prepared-00375.json');
  assert.equal(a.initial_state_sha256, b.initial_state_sha256);
  assert.equal(a.production_steps * a.timestep_fs, b.production_steps * b.timestep_fs);
  assert.equal(MATERIAL_REFINEMENT.coarseK, a.mean_temperature_K);
  assert.equal(MATERIAL_REFINEMENT.fineK, b.mean_temperature_K);
  assert.ok(Math.abs(a.mean_temperature_K - b.mean_temperature_K) < MATERIAL_REFINEMENT.toleranceK);
});

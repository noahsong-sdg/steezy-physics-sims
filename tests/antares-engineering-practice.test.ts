import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { ANTARES_COMPONENTS, lessonValue } from '../src/antares-lessons.js';
import {
  plantAccount,
  PLANT_ACCOUNT_CASES,
  decisionCase,
  mountComponentDecision,
  mountPlantAccount,
} from '../src/antares-engineering-practice.js';
import { mountProcessLesson } from '../src/antares-processes-ui.js';

test('the common energy account closes and counts compressor work only within the cycle', () => {
  const a = plantAccount({
    heat: 100,
    turbine: 40,
    compressor: 15,
    generatorEfficiency: 0.9,
    plantUse: 5,
  });
  assert.deepEqual(a, {
    shaft: 25,
    gross: 22.5,
    cooler: 75,
    generatorLoss: 2.5,
    net: 17.5,
    rejected: 82.5,
    residual: 0,
  });
  for (const heat of [50, 100, 200])
    for (const efficiency of [0, 0.5, 1]) {
      const p = {
          heat,
          turbine: 0.6 * heat,
          compressor: 0.2 * heat,
          generatorEfficiency: efficiency,
          plantUse: 0,
        },
        r = plantAccount(p);
      assert.ok(Math.abs(heat - r.net - r.rejected) < 1e-10);
      assert.equal(r.gross + r.generatorLoss, r.shaft);
      assert.equal(r.shaft + r.cooler, heat);
    }
  const base = PLANT_ACCOUNT_CASES[0],
    moreUse = plantAccount({ ...base, plantUse: base.plantUse + 2 });
  assert.equal(moreUse.net, a.net - 2);
  assert.equal(moreUse.rejected, a.rejected + 2);
});

test('the account rejects impossible input states instead of displaying invented balances', () => {
  const p = PLANT_ACCOUNT_CASES[0];
  for (const invalid of [
    { heat: 0 },
    { heat: NaN },
    { compressor: -1 },
    { turbine: 10 },
    { turbine: 200 },
    { generatorEfficiency: 1.1 },
    { plantUse: 30 },
  ])
    assert.throws(() => plantAccount({ ...p, ...invalid }), RangeError);
});

test('every component choice reverses when the controlling requirements change', () => {
  for (const { id } of ANTARES_COMPONENTS) {
    const initial = decisionCase(id, 0),
      changed = decisionCase(id, 1);
    assert.deepEqual(
      initial.candidates.map((c) => c.feasible),
      [true, false],
      id,
    );
    assert.deepEqual(
      changed.candidates.map((c) => c.feasible),
      [false, true],
      id,
    );
    for (const c of initial.candidates) {
      assert.ok(Number.isFinite(lessonValue(id, c.input)));
      if (id !== 'pipes') assert.equal(c.output, lessonValue(id, c.input));
    }
  }
  assert.throws(() => decisionCase('core', 2), RangeError);
  assert.throws(() => decisionCase('core', NaN), RangeError);
});

test('component practice uses the real control and computes feedback without awarding competence', () => {
  const dom = new JSDOM('<main></main>');
  try {
    const host = dom.window.document.querySelector('main')!,
      calls: number[] = [],
      checks: Event[] = [];
    dom.window.document.addEventListener('antares-learning-check', (event) => checks.push(event));
    mountComponentDecision(host, 'exchanger', (input) => calls.push(input));
    const feedback = () => host.querySelector('[data-decision-feedback]')!.textContent!;
    host.querySelector<HTMLButtonElement>('[data-decision-check]')!.click();
    assert.match(feedback(), /Choose a candidate first/);
    host.querySelector<HTMLInputElement>('input[value="0"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-decision-apply="0"]')!.click();
    assert.deepEqual(calls, [0.01]);
    host.querySelector<HTMLButtonElement>('[data-decision-check]')!.click();
    assert.match(feedback(), /meets both/);
    assert.match(feedback(), /10 K/);
    host.querySelector<HTMLInputElement>('input[value="1"]')!.click();
    assert.match(feedback(), /Choice changed/);
    assert.doesNotMatch(feedback(), /meets both/);
    const select = host.querySelector<HTMLSelectElement>('[data-decision-set]')!;
    select.value = '1';
    select.dispatchEvent(new dom.window.Event('change'));
    assert.equal(feedback(), '');
    assert.equal(host.querySelector('input:checked'), null);
    host.querySelector<HTMLInputElement>('input[value="0"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-decision-check]')!.click();
    assert.match(feedback(), /fails at least one/);
    host.querySelector<HTMLInputElement>('input[value="1"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-decision-check]')!.click();
    assert.match(feedback(), /meets both/);
    assert.deepEqual(checks, []);
  } finally {
    dom.window.close();
  }
});

test('the plant account requires a prediction and clears the revealed answer for a new case', () => {
  const dom = new JSDOM('<main></main>');
  try {
    const host = dom.window.document.querySelector('main')!;
    mountPlantAccount(host);
    const answer = host.querySelector<HTMLInputElement>('[data-account-answer]')!,
      result = host.querySelector<HTMLElement>('[data-account-result]')!,
      feedback = host.querySelector('[data-account-feedback]')!;
    assert.equal(result.hidden, true);
    host.querySelector<HTMLButtonElement>('[data-account-check]')!.click();
    assert.match(feedback.textContent!, /finite prediction/);
    assert.equal(result.hidden, true);
    answer.value = '17.5';
    host.querySelector<HTMLButtonElement>('[data-account-check]')!.click();
    assert.match(feedback.textContent!, /agrees/);
    assert.equal(result.hidden, false);
    assert.match(result.textContent!, /100 = 17.5 \+ 75 \+ 2.5 \+ 5 kW/);
    answer.value = '99';
    answer.dispatchEvent(new dom.window.Event('input'));
    assert.equal(result.hidden, true);
    assert.match(feedback.textContent!, /Prediction changed/);
    const select = host.querySelector<HTMLSelectElement>('[data-account-case]')!;
    select.value = '1';
    select.dispatchEvent(new dom.window.Event('change'));
    assert.equal(answer.value, '');
    assert.equal(result.hidden, true);
    assert.equal(result.textContent, '');
    answer.value = '17.5';
    host.querySelector<HTMLButtonElement>('[data-account-check]')!.click();
    assert.match(feedback.textContent!, /Recalculate/);
    assert.match(result.textContent!, /21.44/);
  } finally {
    dom.window.close();
  }
});

test('boundary annotations follow calculated controls while the common account survives component changes', () => {
  const dom = new JSDOM('<main></main>');
  try {
    const host = dom.window.document.querySelector('main')!,
      lesson = mountProcessLesson(host, () => {});
    lesson.select('pipes', 400);
    assert.match(
      host.querySelector('[data-process-boundary-value]')!.textContent!,
      /Vapor flow \/ mg\/s: 100/,
    );
    lesson.update(800);
    assert.match(host.querySelector('[data-process-boundary-value]')!.textContent!, /200/);
    const account = host.querySelector('[data-account-case]');
    lesson.select('core');
    assert.equal(host.querySelector('[data-account-case]'), account);
    assert.match(host.textContent!, /Moderation slows neutrons/);
    assert.match(host.textContent!, /stored thermal energy/);
    assert.match(host.textContent!, /decay heat/);
    assert.equal(host.querySelectorAll('.component-decision').length, 1);
  } finally {
    dom.window.close();
  }
});

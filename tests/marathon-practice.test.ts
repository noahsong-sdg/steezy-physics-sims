import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  fuelAccount,
  BEAM_PRACTICE_RECORDS,
  BEAM_REQUIREMENTS,
  beamPracticeChoices,
  mountMarathonPractice,
  type FuelAccountInput,
} from '../src/marathon-practice.js';
import { simulateCoupledTarget, DEFAULT_COUPLED_TARGET } from '../src/coupled-target.js';
import { DEFAULT_FUSION_BEAM } from '../src/fusion-reactor.js';
import { appendEngineeringDecision, componentDecision } from '../src/component-decisions.js';
import { separatorComponents, fusionComponents } from '../src/component-catalog.js';
import { FUEL_COMPONENTS } from '../src/fuel-centrifuge-geometry.js';
import { setupPlantGuide, plantCycleDiagram } from '../src/guide-plant.js';

const input: FuelAccountInput = {
  burnGDay: 1,
  burnFraction: 0.05,
  exhaustRecovery: 0.99,
  breedingRatio: 1.2,
  extractionEfficiency: 0.95,
  delayDays: 5,
  days: 30,
  initialG: 15,
};
const close = (a: number, b: number, tolerance = 1e-10) =>
  assert.ok(Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('fuel account closes all destinations and needs initial fuel despite breeding above burn', () => {
  const r = fuelAccount(input);
  close(r.feed, 20);
  close(r.returned, 18.81);
  close(r.draw, 1.19);
  close(r.received, 28.5);
  close(r.queued, 6);
  close(r.exhaustLoss, 5.7);
  close(r.extractionLoss, 1.5);
  close(r.burned, 30);
  close(r.available, 7.8);
  close(r.minimumInitial, 7.2);
  close(r.residual, 0);
  close(fuelAccount({ ...input, delayDays: 10 }).minimumInitial, 12.9);
  for (const delayDays of [0, 5, 30, 40])
    for (const breedingRatio of [0, 1.2, 3])
      for (const exhaustRecovery of [0, 0.99, 1]) {
        const c = { ...input, delayDays, breedingRatio, exhaustRecovery },
          account = fuelAccount(c);
        close(account.residual, 0);
        for (const days of [0, Math.min(delayDays, 30), 30])
          assert.ok(
            fuelAccount({ ...c, initialG: account.minimumInitial, days }).available >= -1e-10,
          );
      }
  close(fuelAccount({ ...input, breedingRatio: 3 }).minimumInitial, 5.95);
  close(fuelAccount({ ...input, days: 2 }).minimumInitial, 2.38);
  assert.ok(
    fuelAccount({ ...input, initialG: 0 }).available < 0,
    'An infeasible schedule must not be clipped into a plausible inventory.',
  );
});

test('fuel account rejects invalid domains and numerical overflow', () => {
  for (const c of [
    { burnFraction: 0 },
    { burnFraction: 2 },
    { exhaustRecovery: -1 },
    { extractionEfficiency: 2 },
    { delayDays: -1 },
    { days: Infinity },
    { initialG: NaN },
    { burnGDay: Number.MAX_VALUE, burnFraction: Number.MIN_VALUE },
  ])
    assert.throws(() => fuelAccount({ ...input, ...c }), RangeError);
  close(fuelAccount({ ...input, burnGDay: 0 }).minimumInitial, 0);
});

test('saved beam-cycle examples match the existing coupled solver and requirements reverse the feasible choice', () => {
  const beam = {
    ...DEFAULT_FUSION_BEAM,
    stoppingModel: 'geant4-bragg' as const,
    materialColumnM2: 1e22,
    targetColumnM2: 1e22,
    exposureS: 2,
    beamCurrentA: 0.001,
    beamAreaM2: 0.0001,
  };
  for (const record of BEAM_PRACTICE_RECORDS) {
    const r = simulateCoupledTarget(beam, {
      ...DEFAULT_COUPLED_TARGET,
      depthCells: 4,
      backingCells: 2,
      samples: 20,
      cooldownS: 1,
      maxStepS: 0.1,
      replacementProbability: 0.6,
      pulseDuty: record.duty,
    });
    close(r.final.cumulativeNeutrons, record.neutrons, 1e-7);
    close(Math.max(...r.history.flatMap((s) => s.temperatureK)), record.temperatureK, 1e-7);
    close(r.final.energy.incidentBeamJ, record.beamJ, 1e-7);
    close(r.final.tritiumFraction.reduce((a, b) => a + b, 0) / 4, record.remaining, 1e-7);
    close(r.final.timeS, 3);
    close(r.final.beamOnS, 2 * record.duty);
  }
  assert.deepEqual(BEAM_REQUIREMENTS.map(beamPracticeChoices), [['B'], ['A'], []]);
});

test('practice uses current inputs, removes stale feedback, and keeps uncertainty separate from numerical agreement', (t) => {
  const dom = new JSDOM('<main></main>');
  t.after(() => dom.window.close());
  const doc = dom.window.document,
    root = mountMarathonPractice(doc.querySelector('main')!);
  const change = (selector: string, value: string) => {
    const control = root.querySelector<HTMLInputElement>(selector)!;
    control.value = value;
    control.dispatchEvent(new dom.window.Event('input'));
    control.dispatchEvent(new dom.window.Event('change'));
  };
  const click = (selector: string) => root.querySelector<HTMLButtonElement>(selector)!.click();
  change('[data-fuel-answer]', '7.2');
  click('[data-fuel-check]');
  assert.match(root.querySelector('[data-fuel-feedback]')!.textContent!, /calculation agrees/);
  change('[data-fuel-answer]', '999');
  assert.doesNotMatch(
    root.querySelector('[data-fuel-feedback]')!.textContent!,
    /calculation agrees/,
  );
  click('[data-fuel-check]');
  assert.match(
    root.querySelector('[data-fuel-feedback]')!.textContent!,
    /Calculate the largest supply deficit/,
  );
  change('[data-fuel-answer]', '7.2');
  click('[data-fuel-check]');
  assert.match(root.querySelector('[data-fuel-feedback]')!.textContent!, /calculation agrees/);
  change('[data-fuel="delayDays"]', '10');
  assert.doesNotMatch(
    root.querySelector('[data-fuel-feedback]')!.textContent!,
    /calculation agrees/,
  );
  click('[data-fuel-check]');
  assert.match(root.querySelector('[data-fuel-feedback]')!.textContent!, /12.9 g/);
  change('[data-fuel="burnFraction"]', '0');
  assert.equal(root.querySelector('[data-fuel-result]')!.children.length, 0);
  change('[data-beam-answer]', 'B');
  click('[data-beam-check]');
  assert.match(root.querySelector('[data-beam-feedback]')!.textContent!, /agree with your choice/);
  click('[data-beam-next]');
  assert.equal(root.querySelector<HTMLSelectElement>('[data-beam-answer]')!.value, '');
  assert.equal(root.querySelector('[data-beam-feedback]')!.textContent, '');
  change('[data-beam-answer]', 'A');
  click('[data-beam-check]');
  assert.match(root.querySelector('[data-beam-feedback]')!.textContent!, /Feasible cases: A/);
  click('[data-beam-next]');
  change('[data-beam-answer]', 'none');
  click('[data-beam-check]');
  assert.match(root.querySelector('[data-beam-feedback]')!.textContent!, /Feasible cases: none/);
  change('[data-refine-answer]', '0.96');
  change('[data-refine-claim]', 'numeric');
  click('[data-refine-check]');
  assert.match(
    root.querySelector('[data-refine-feedback]')!.textContent!,
    /does not resolve measurement disagreement/,
  );
  change('[data-refine-claim]', 'validated');
  click('[data-refine-check]');
  assert.doesNotMatch(
    root.querySelector('[data-refine-feedback]')!.textContent!,
    /arithmetic and conclusion agree/,
  );
  change('[data-drive-answer]', 'zero');
  click('[data-drive-check]');
  assert.match(root.querySelector('[data-drive-feedback]')!.textContent!, /J = 0/);
  assert.doesNotMatch(root.textContent!, /competence passed|certified understanding/);
});

test('every inspected hardware component gets a decision boundary and independent evidence need', (t) => {
  const dom = new JSDOM('<main></main>');
  t.after(() => dom.window.close());
  const host = dom.window.document.querySelector('main')!;
  for (const [kind, components] of [
    ['separator', separatorComponents],
    ['fusion', fusionComponents],
    ['fuel', FUEL_COMPONENTS],
  ] as const) {
    for (const c of components) {
      const decision = componentDecision(c.id, kind);
      assert.ok(decision, `${kind}/${c.id}`);
      assert.ok(Object.values(decision).every((value) => value.length > 30));
      appendEngineeringDecision(host, c.id, kind);
      assert.equal(host.querySelectorAll('[data-engineering-decision]').length, 1);
      assert.match(
        host.textContent!,
        /Interfaces:.*Options:.*Constraint:.*Failure:.*Required evidence:/s,
      );
    }
  }
  appendEngineeringDecision(host, 'unknown', 'fuel');
  assert.equal(host.children.length, 0);
});

test('reader mounts the appropriate practice beside its existing tutorial and does not duplicate it', (t) => {
  for (const [body, topic] of [
    [plantCycleDiagram(), 'fuel'],
    ['<a data-guide-action="beamTarget"></a>', 'beam'],
    ['<h1>Model accuracy</h1>', 'checks'],
    ['<div data-drive-diagram></div>', 'drive'],
  ]) {
    const dom = new JSDOM(`<main>${body}</main>`);
    t.after(() => dom.window.close());
    const doc = dom.window.document;
    setupPlantGuide(doc);
    setupPlantGuide(doc);
    assert.equal(doc.querySelectorAll('[data-marathon-practice]').length, 1);
    assert.deepEqual(
      [...doc.querySelectorAll<HTMLElement>('[data-practice-topic]')]
        .filter((section) => !section.hidden)
        .map((section) => section.dataset.practiceTopic),
      [topic],
    );
  }
});

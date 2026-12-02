import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

for (const lesson of [
  {
    number: '04',
    id: 'process-study',
    heading: 'Can a separator deliver useful product at acceptable power?',
    answer: 'Check the process answer',
    prediction: 'Predict before reading the process answer',
    equations: ['process-product', 'ion-loss-floor'],
    limits: ['not a self-consistent discharge result', 'not establish independent learner mastery'],
  },
  {
    number: '07',
    id: 'operating-study',
    heading: 'Which target uncertainty controls the operating conclusion?',
    answer: 'Check the operating answer',
    prediction: 'Predict before reading the operating answer',
    equations: ['target-forcing-screen', 'activation-operating-study'],
    limits: ['not a validated film', 'does not bound unmodeled activation products'],
  },
]) {
  test(`tutorial ${lesson.number} includes the assessed process study in its contents`, (t) => {
    const source = readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${lesson.number}.md`, 'utf8');
    const config = numberedTutorials.find((item) => item.number === lesson.number)!;
    const dom = new JSDOM(
      understandingPage(source, 'd677b5e9d8f62445ed5835fc3e12458c83db17c8', config),
    );
    t.after(() => dom.window.close());
    const doc = dom.window.document;
    const heading = doc.getElementById(lesson.id);
    assert.equal(heading?.textContent, lesson.heading);
    assert.ok(doc.querySelector(`.guide-contents a[href="#${lesson.id}"]`));
    const answer = [...doc.querySelectorAll('details')].find(
      (d) => d.querySelector('summary')?.textContent === lesson.answer,
    )!;
    assert.ok(answer);
    assert.equal(answer.open, false);
    assert.ok(source.indexOf(lesson.prediction) < source.indexOf(lesson.answer));
    for (const limit of lesson.limits) assert.ok(doc.body.textContent?.includes(limit));
    for (const equation of lesson.equations)
      assert.ok(doc.querySelector(`[data-equation-plot="${equation}"]`));
    assert.equal(doc.querySelectorAll('.katex-error').length, 0);
    assert.ok(
      [...doc.querySelectorAll('a')].some((a) =>
        a.getAttribute('href')?.includes('graduate-process-studies-20261130'),
      ),
    );
  });
}

test('loss assessment preserves demand versus supply and unresolved wall physics', () => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-04.md', 'utf8');
  assert.ok(source.includes('Check the discharge and wall answer'));
  assert.ok(source.includes('not another independent source'));
  assert.ok(source.includes('rareﬁcation') || source.includes('rarefaction'));
  assert.ok(source.includes('graduate-study-losses-20261130'));
});

test('combined target assessment keeps source identity, peak bounds and sampling limits visible', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-07.md', 'utf8');
  const config = numberedTutorials.find((item) => item.number === '07')!;
  const dom = new JSDOM(
    understandingPage(source, 'd677b5e9d8f62445ed5835fc3e12458c83db17c8', config),
  );
  t.after(() => dom.window.close());
  const answer = [...dom.window.document.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the combined-heating answer',
  );
  assert.ok(answer);
  assert.equal(answer.open, false);
  for (const phrase of [
    'superposition',
    'empty scores',
    'not a physical energy ledger',
    'arbitrary sub-bin',
    'activation',
  ])
    assert.ok(source.includes(phrase));
  assert.ok(
    source.indexOf('Predict before reading the combined-heating answer') <
      source.indexOf('Check the combined-heating answer'),
  );
  assert.equal(dom.window.document.querySelectorAll('.katex-error').length, 0);
});

for (const [number, label, limits] of [
  [
    '04',
    'Check the stationary compatibility answer',
    [
      'not terminal electrical power',
      'above light speed',
      'not predict extreme power requirements',
    ],
  ],
  [
    '07',
    'Check the target evidence-priority answer',
    [
      'passes 0.05 K across all 18 admitted input cases',
      'not promotion of the old 2 K screen',
      'before a life prediction',
    ],
  ],
] as const) {
  test(`tutorial ${number} retains the new physical acceptance boundary`, (t) => {
    const source = readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${number}.md`, 'utf8');
    const config = numberedTutorials.find((item) => item.number === number)!;
    const dom = new JSDOM(
      understandingPage(source, '95b1075b1702f3055ad922f30e0fadd4968b5616', config),
    );
    t.after(() => dom.window.close());
    const answer = [...dom.window.document.querySelectorAll('details')].find(
      (d) => d.querySelector('summary')?.textContent === label,
    );
    assert.ok(answer);
    assert.equal(answer.open, false);
    for (const limit of limits) assert.ok(answer.textContent?.includes(limit));
    assert.equal(dom.window.document.querySelectorAll('.katex-error').length, 0);
  });
}

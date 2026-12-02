import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

for (const [number, answer, phrases] of [
  [
    '04',
    'Check the charge-trajectory answer',
    ['4860', 'integrated', 'identifi', 'not measured confinement', 'independent study assessment'],
  ],
  [
    '07',
    'Check the joint-operating answer',
    ['7153', 'excluded', 'constitutive', 'different thermal operators'],
  ],
] as const) {
  test(`tutorial ${number} connects decision limits to a closed assessment`, (t) => {
    const source = readFileSync(`docs/UNDERSTANDING-MASS-SPINNER-${number}.md`, 'utf8');
    const config = numberedTutorials.find((item) => item.number === number)!;
    const dom = new JSDOM(
      understandingPage(source, 'd677b5e9d8f62445ed5835fc3e12458c83db17c8', config),
    );
    t.after(() => dom.window.close());
    const doc = dom.window.document;
    const panel = [...doc.querySelectorAll('details')].find(
      (d) => d.querySelector('summary')?.textContent === answer,
    );
    assert.ok(panel);
    assert.equal(panel.open, false);
    for (const phrase of phrases) assert.ok(source.includes(phrase), phrase);
    assert.equal(doc.querySelectorAll('.katex-error').length, 0);
    assert.ok(doc.querySelector('a[href*="graduate-decision-closure-20261130"]'));
  });
}
test('assessment preserves absent learner and reviewer evidence', () => {
  const path = 'docs/requirements/studies/MARATHON-ASSESSMENT.md';
  assert.ok(existsSync(path));
  const source = readFileSync(path, 'utf8');
  assert.match(source, /No completed learner submission or named reviewer/);
  assert.match(source, /initial answer before/);
  assert.match(source, /not learner evidence or independent human review/);
  assert.match(source, /f=0.015/);
});

test('joint nuclear lesson separates a recalculated response from physical qualification', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-07.md', 'utf8');
  const config = numberedTutorials.find((item) => item.number === '07')!;
  const dom = new JSDOM(
    understandingPage(source, 'd677b5e9d8f62445ed5835fc3e12458c83db17c8', config),
  );
  t.after(() => dom.window.close());
  const answer = [...dom.window.document.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the joint-nuclear answer',
  );
  assert.ok(answer);
  assert.equal(answer.open, false);
  for (const text of [
    'eight transitional-flow cases excluded',
    'not an actual combined peak',
    'cold-source',
    'delayed-activation',
  ])
    assert.ok(source.includes(text), text);
  assert.ok(dom.window.document.querySelector('a[href*="graduate-joint-nuclear-20261130"]'));
  assert.equal(dom.window.document.querySelectorAll('.katex-error').length, 0);
});

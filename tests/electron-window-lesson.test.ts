import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

test('the data-window lesson separates integration from complete physical rates', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-06.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      'd677b5e9d8f62445ed5835fc3e12458c83db17c8',
      numberedTutorials.find((item) => item.number === '06')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const heading = [...doc.querySelectorAll('h2')].find(
    (h) => h.textContent === 'Can a partial rate pass every numerical check?',
  )!;
  assert.ok(heading?.id);
  assert.ok(doc.querySelector(`.guide-contents a[href="#${heading.id}"]`));
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the data-window answer',
  )!;
  assert.equal(answer.open, false);
  assert.ok(
    source.indexOf('Predict before reading the data-window answer') <
      source.indexOf('Check the data-window answer'),
  );
  assert.match(answer.textContent!, /cannot bound the missing rate/);
  assert.match(answer.textContent!, /not a measured uncertainty interval/);
  const equation = doc.querySelector(
    'math[aria-label="Window rate equals Maxwellian prefactor times the finite energy integral"]',
  );
  assert.ok(equation);
  assert.equal(doc.querySelectorAll('.katex-error').length, 0);
  assert.ok(doc.querySelector('a[href*="WINDOW-RATE-RESULTS"]'));
  assert.match(doc.body.textContent!, /does not establish independent learner mastery/);
});

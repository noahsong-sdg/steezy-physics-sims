import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

test('radiation lesson keeps escape, accounting and convergence distinct', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      '0a7006b99aea661bd954031c2c7cc88877ea8443',
      numberedTutorials.find((p) => p.number === '03')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the radiation answers',
  );
  assert.ok(answer);
  assert.equal(answer.open, false);
  assert.match(answer.textContent!, /Later emission and collisional destruction compete/);
  assert.match(answer.textContent!, /1.853% change fails the 0.1% limit/);
  assert.match(answer.textContent!, /= 0.56/);
  assert.ok(
    source.indexOf('Predict before reading the radiation answers') <
      source.indexOf('Check the radiation answers'),
  );
  assert.match(doc.body.textContent!, /not watts from the rotor/);
  const link = [...doc.querySelectorAll('a')].find(
    (a) => a.textContent === 'surface-grid assessment',
  );
  assert.ok(link?.getAttribute('href')?.includes('graduate-two-level-mesh-20261130'));
});

test('occupation lesson derives population balance without claiming transport', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      '99941f06bfbb642b6b9bc4352ce54b9a415de32e',
      numberedTutorials.find((p) => p.number === '03')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the occupation answers',
  );
  assert.ok(answer);
  assert.equal(answer.open, false);
  assert.match(answer.textContent!, /3\/\(1\+4\) = 0.6/);
  assert.match(answer.textContent!, /3\/4 = 0.75/);
  assert.match(doc.body.textContent!, /does not solve transport or calculate escaping power/);
  assert.ok(
    source.indexOf('Predict before reading the occupation answers') <
      source.indexOf('Check the occupation answers'),
  );
  const evidence = [...doc.querySelectorAll('a')].find(
    (a) => a.textContent === 'prescribed-radiation study',
  );
  assert.ok(evidence?.getAttribute('href')?.includes('graduate-prescribed-radiation-20261130'));
  const primary = [...doc.querySelectorAll('a')].find(
    (a) => a.textContent === 'Einstein-rate derivation',
  );
  assert.equal(
    primary?.getAttribute('href'),
    'https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf',
  );
});

test('solver lesson separates optimizer termination from physical balance', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      '07438e5eb77675639fe2c71c40b6f2fdf7c9f1e7',
      numberedTutorials.find((p) => p.number === '03')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the solver answers',
  );
  assert.ok(answer);
  assert.equal(answer.open, false);
  assert.match(answer.textContent!, /about 34.1/);
  assert.match(answer.textContent!, /not physical time evolution/);
  assert.ok(
    source.indexOf('Predict before reading the solver answers') <
      source.indexOf('Check the solver answers'),
  );
  const evidence = [...doc.querySelectorAll('a')].find(
    (a) => a.textContent === 'bounded three-level reference',
  );
  assert.ok(evidence?.getAttribute('href')?.includes('graduate-three-level-reference-20261130'));
});

test('agreement lesson distinguishes shared discretization error and local cancellation', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      '38c4fcf292b9791073311a2fd1ad3f48070a44d1',
      numberedTutorials.find((p) => p.number === '03')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the agreement answers',
  );
  assert.ok(answer);
  assert.equal(answer.open, false);
  assert.match(answer.textContent!, /share the same discretization error/);
  assert.match(answer.textContent!, /8.83% spatial change still fails the 0.1% limit/);
  assert.match(answer.textContent!, /absolute change is 0.002/);
  assert.match(answer.textContent!, /local population change is 1.40e−4, above its 1e−4 limit/);
  const followup = [...doc.querySelectorAll('a')].find(
    (a) => a.textContent === '64/128-cell follow-up',
  );
  assert.ok(followup?.getAttribute('href')?.includes('FINE-RESULT.md'));
  assert.match(doc.body.textContent!, /no case passes every spatial limit/);
  assert.ok(
    source.indexOf('Predict before reading the agreement answers') <
      source.indexOf('Check the agreement answers'),
  );
  const evidence = [...doc.querySelectorAll('a')].find(
    (a) => a.textContent === 'coupled multilevel mesh study',
  );
  assert.ok(evidence?.getAttribute('href')?.includes('graduate-three-level-native-20261130'));
});

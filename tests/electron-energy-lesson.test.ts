import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md', 'utf8');
const tutorial = numberedTutorials.find((item) => item.number === '03')!;
const render = () =>
  new JSDOM(understandingPage(source, '4ebb3b6481e4a8648665f4dec56ec94795c51ae1', tutorial));

test('electron energy has a contents landmark and a checked charge-change example', (t) => {
  const dom = render();
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.equal(doc.getElementById('electron-energy')?.tagName, 'H2');
  assert.ok(doc.querySelector('.guide-contents a[href="#electron-energy"]'));
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the electron-energy answer',
  )!;
  assert.equal(answer.open, false);
  assert.ok(
    source.indexOf('Predict before reading the electron-energy answer') <
      source.indexOf('Check the electron-energy answer'),
  );
  const values = [...answer.querySelectorAll('tbody tr')].map((row) =>
    Number.parseFloat(row.children[1]!.textContent!),
  );
  const ionization = 5.391714996,
    energy = 1.5 * 0.01 * 10 + 0.01 * ionization,
    potential = 0.02 * ionization;
  const expected = [energy, potential, energy - potential, (energy - potential) / (1.5 * 0.02)];
  values.forEach((v, i) => assert.ok(Math.abs(v - expected[i]!) < 5e-4));
  assert.match(answer.textContent!, /ignores the change in potential storage/);
  assert.ok(
    doc.querySelector(
      'a[href="https://physics.nist.gov/cgi-bin/ASD/ie.pl?format=0&spectra=Li&units=1"]',
    ),
  );
});

test('the derivation keeps changing electron capacity and internal heat transfer explicit', (t) => {
  const dom = render();
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('.katex-error').length, 0);
  assert.equal(doc.querySelectorAll('.equation-static math').length, 4);
  assert.equal(doc.querySelectorAll('.equation-static button').length, 0);
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the power-balance answer',
  )!;
  assert.equal(answer.open, false);
  for (const phrase of [
    'holds Ue constant at that instant',
    'does not hold Te constant',
    'Both terms are signed',
  ]) {
    assert.ok(answer.textContent!.includes(phrase));
  }
  for (const phrase of [
    'Internal elastic transfer cancels',
    'does not calculate the relaxation needed',
    'live coupled-separation model does not calculate',
    'does not establish independent learner mastery',
  ]) {
    assert.ok(doc.body.textContent!.includes(phrase), phrase);
  }
  assert.ok(doc.querySelector('a[href*="graduate-reaction-thermal-20261130"]'));
});

test('the approximation exercise distinguishes numerical evidence from physical validity', (t) => {
  const dom = render();
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the electrical-response answer',
  )!;
  assert.equal(answer.open, false);
  assert.match(answer.textContent!, /1 − A = −0.2/);
  assert.match(answer.textContent!, /does not bound error in integrated current or heating/);
  assert.match(answer.textContent!, /not measure a real electron distribution/);
  assert.ok(
    source.indexOf('Predict before reading the electrical-response answer') <
      source.indexOf('Check the electrical-response answer'),
  );
  assert.ok(doc.querySelector('a[href*="graduate-electrical-power-regime-20261130"]'));
  const accuracy = new JSDOM(
    understandingPage(
      readFileSync('docs/UNDERSTANDING-MASS-SPINNER-06.md', 'utf8'),
      '4ebb3b6481e4a8648665f4dec56ec94795c51ae1',
      numberedTutorials.find((item) => item.number === '06')!,
    ),
  );
  t.after(() => accuracy.window.close());
  for (const anchor of ['electron-energy', 'electrical-response-regime']) {
    assert.ok(accuracy.window.document.querySelector(`a[href="/tutorial-03.html#${anchor}"]`));
    assert.ok(doc.getElementById(anchor));
  }
});

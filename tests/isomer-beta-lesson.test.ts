import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

test('isomer and beta lesson connects derivations, evidence, and unresolved physics', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-07.md', 'utf8');
  const config = numberedTutorials.find((item) => item.number === '07')!;
  const dom = new JSDOM(
    understandingPage(source, '0481faac88124109c152982c805b74962ec0c387', config),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.ok(doc.getElementById('isomer-beta-evidence'));
  const heading = [...doc.querySelectorAll('h2')].find(
    (h) => h.textContent === 'Test missing states and charged decay heat',
  )!;
  assert.ok(heading);
  assert.ok(doc.querySelector(`.guide-contents a[href="#${heading.id}"]`));
  for (const [label, before, phrases] of [
    [
      'Check the missing-isomer answer',
      'Predict first: a populated isomer',
      ['one-barn', 'fails the steel', 'conditional'],
    ],
    [
      'Check the beta-deposition answer',
      'Calculate first: divide target deposition',
      ['51.39%', '0.003722', 'not a resolved recipient-depth'],
    ],
    [
      'Check the isomer and beta assessment criteria',
      'Investigate before making an operating claim',
      ['Hf182_m1', 'Ta182_m2', 'Tc100', 'remain false'],
    ],
  ] as const) {
    assert.ok(source.indexOf(before) < source.indexOf(label));
    const answer = [...doc.querySelectorAll('details')].find(
      (d) => d.querySelector('summary')?.textContent === label,
    )!;
    assert.ok(answer);
    assert.equal(answer.open, false);
    for (const phrase of phrases) assert.ok(answer.textContent?.includes(phrase), phrase);
  }
  assert.ok(doc.querySelector('a[href*="graduate-isomer-electron-20261201"]'));
  assert.equal(doc.querySelectorAll('.katex-error').length, 0);
  assert.match(source, /earlier listed-channel bound of 8.81e-10 does not cover/);
});

test('scattering extension links state identity, source uncertainty, and unresolved convergence', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-07.md', 'utf8');
  const config = numberedTutorials.find((item) => item.number === '07')!;
  const dom = new JSDOM(
    understandingPage(source, '0481faac88124109c152982c805b74962ec0c387', config),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.ok(doc.getElementById('scattered-beta-evidence'));
  const heading = [...doc.querySelectorAll('h2')].find(
    (h) => h.textContent === 'Check product data and scattered beta heat',
  )!;
  assert.ok(doc.querySelector(`.guide-contents a[href="#${heading.id}"]`));
  assert.ok(config.topics.some((topic) => topic.id === heading.id));
  for (const [label, prediction, phrases] of [
    [
      'Check the product-data prediction',
      'Predict first: if three',
      ['128 times', 'one-barn', '3.148'],
    ],
    [
      'Check the scattering prediction',
      'Predict first: can a correct',
      ['31.6–33.1%', '24 resolve', 'gate therefore remains open'],
    ],
    [
      'Check the scattering assessment criteria',
      'Investigate before a thermal replay',
      ['total variation', '3.241e-10', 'not measurement uncertainty', 'No new coupled temperature'],
    ],
  ] as const) {
    assert.ok(source.indexOf(prediction) < source.indexOf(label));
    const answer = [...doc.querySelectorAll('details')].find(
      (d) => d.querySelector('summary')?.textContent === label,
    )!;
    assert.ok(answer);
    assert.equal(answer.open, false);
    for (const phrase of phrases) assert.ok(answer.textContent?.includes(phrase), phrase);
  }
  assert.ok(doc.querySelector('a[href*="graduate-activation-scattering-20261201"]'));
  assert.ok(doc.querySelector('a[href*="zenodo.7810951"]'));
  assert.equal(doc.querySelectorAll('.katex-error').length, 0);
});

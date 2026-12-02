import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

test('source iteration lesson connects numerical updates, block means and failure evidence', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-07.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      '00649d4611b03bba8632f21b150ea1552f406708',
      numberedTutorials.find((p) => p.number === '07')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('.katex-error').length, 0);
  const staticCount = [...source.matchAll(/^```math-static$/gm)].length;
  assert.ok(staticCount >= 2);
  assert.equal(doc.querySelectorAll('.equation-static math').length, staticCount);
  assert.equal(doc.querySelectorAll('.equation-static button').length, 0);
  const answer = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the iteration answers',
  )!;
  assert.equal(answer.open, false);
  assert.match(answer.textContent!, /\(90−20\)\/20 = 3.5/);
  assert.match(answer.textContent!, /mean changes from 0.2 to 0.3/);
  assert.match(answer.textContent!, /no physical time step/);
  assert.ok(
    source.indexOf('Predict before reading the answers') <
      source.indexOf('Check the iteration answers'),
  );
  for (const label of [
    'forward iteration study',
    'native stage trace',
    'volume-estimator comparison',
  ]) {
    const link = [...doc.querySelectorAll('a')].find((a) => a.textContent === label)!;
    assert.match(link.href, /docs\/reviews\/graduate-steel-/);
  }
  assert.match(doc.body.textContent!, /positive cumulative mean can hide/);
});

test('integration-ray lesson separates physical source, quadrature and vacuum tracks', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-07.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      '14844832ce2bf8ad5dc44b3357d0ed05274d3747',
      numberedTutorials.find((p) => p.number === '07')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const heading = [...doc.querySelectorAll('h3')].find(
    (h) => h.textContent === 'Is an integration ray a physical neutron?',
  );
  assert.ok(heading);
  const answers = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the sampling answers',
  )!;
  assert.equal(answers.open, false);
  assert.match(answers.textContent!, /physical source rate stays fixed/);
  assert.match(answers.textContent!, /full calculation domain/);
  assert.match(answers.textContent!, /incoming angular flux must become zero/);
  assert.ok(
    source.indexOf('Predict before reading the sampling answers') <
      source.indexOf('Check the sampling answers'),
  );
  const guide = [...doc.querySelectorAll('a')].find(
    (a) => a.textContent === 'OpenMC ray-source and sampling guide',
  )!;
  assert.equal(
    guide.href,
    'https://docs.openmc.org/en/stable/usersguide/random_ray.html#ray-source',
  );
  assert.match(doc.body.textContent!, /cannot correct an omitted reaction/);
});

test('rare-path lesson links source feedback to evidence without claiming convergence', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-07.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      '067cba27fd27d5593678e0f6067692d8e0ee8a91',
      numberedTutorials.find((p) => p.number === '07')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.ok(
    [...doc.querySelectorAll('h3')].some(
      (h) => h.textContent === 'Can one rare path affect several iterations?',
    ),
  );
  const answers = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the rare-path answers',
  )!;
  assert.equal(answers.open, false);
  assert.match(answers.textContent!, /101\/200 = 50.5%/);
  assert.match(answers.textContent!, /numerical, not a physical transient/);
  assert.match(answers.textContent!, /inactive iterations alone do not prove convergence/);
  assert.ok(
    source.indexOf('Predict before reading the rare-path answers') <
      source.indexOf('Check the rare-path answers'),
  );
  for (const [label, path] of [
    ['source-connected ray study', 'graduate-steel-flux-origin-20261130'],
    ['source equation audit', 'graduate-steel-source-feedback-20261130'],
  ]) {
    const link = [...doc.querySelectorAll('a')].find((a) => a.textContent === label)!;
    assert.ok(link.href.includes(path!));
  }
  assert.match(doc.body.textContent!, /do not establish physical benchmark agreement/);
  assert.match(doc.body.textContent!, /correlate neighboring iterations/);
});

test('source-shape lesson separates physical source inputs, numerical support and sampling', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-07.md', 'utf8');
  const dom = new JSDOM(
    understandingPage(
      source,
      'e7fbfcfc44ae88a6fd7adcd5c0093e7a06c66983',
      numberedTutorials.find((p) => p.number === '07')!,
    ),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  const answers = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the source-shape answers',
  )!;
  assert.equal(answers.open, false);
  assert.match(answers.textContent!, /factor of eight/);
  assert.match(answers.textContent!, /fewer numerical tracks/);
  assert.match(answers.textContent!, /physical validation remain separate/);
  assert.ok(
    source.indexOf('Predict before reading the source-shape answers') <
      source.indexOf('Check the source-shape answers'),
  );
  for (const label of [
    'native point-source mapping',
    'local source-mesh study',
    'source-coverage protocol',
  ]) {
    const link = [...doc.querySelectorAll('a')].find((a) => a.textContent === label)!;
    assert.ok(link.getAttribute('href')?.includes('github.com/'));
  }
});

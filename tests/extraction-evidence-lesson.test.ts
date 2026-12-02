import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

test('extraction lesson separates prediction, derived rates, retained evidence and model limits', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-04.md', 'utf8');
  const tutorial = numberedTutorials.find((t) => t.number === '04')!;
  const dom = new JSDOM(
    understandingPage(source, '482624f9649ea7e60031fba3df0d725ebcb5865e', tutorial),
  );
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('.katex-error').length, 0);
  const staticCount = [...source.matchAll(/^```math-static$/gm)].length;
  assert.ok(staticCount >= 2);
  assert.equal(doc.querySelectorAll('.equation-static math').length, staticCount);
  assert.equal(doc.querySelectorAll('.equation-static button').length, 0);
  assert.equal(
    doc.querySelectorAll('.equation math').length,
    [...source.matchAll(/^```math$/gm)].length,
  );
  assert.doesNotMatch(source, /[\x00-\x08\x0b\x0c\x0e-\x1f]/);
  const results = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Show the retained wall-capture results',
  )!;
  assert.equal(results.open, false);
  assert.ok(
    source.indexOf('Predict before opening the results') <
      source.indexOf('Show the retained wall-capture results'),
  );
  const interpretation = [...doc.querySelectorAll('details')].find(
    (d) => d.querySelector('summary')?.textContent === 'Check the wall-capture interpretation',
  )!;
  assert.equal(interpretation.open, false);
  const evidence = JSON.parse(readFileSync('tests/fixtures/outlet-wall-evidence.json', 'utf8'));
  const cases = evidence.finest.filter(
    (r: { tau_s: number; width: number; wall_tau: number }) =>
      r.tau_s === 0.5 && r.width === 0.125 && [0, 1].includes(r.wall_tau),
  );
  assert.equal(cases.length, 2);
  for (const row of cases) {
    assert.ok(results.textContent!.includes((row.purity * 100).toFixed(4) + '%'));
    assert.ok(results.textContent!.includes((row.recovery * 100).toFixed(4) + '%'));
    assert.ok(results.textContent!.includes(row.product_rate.toFixed(6)));
  }
  assert.match(interpretation.textContent!, /44.7%/);
  assert.match(doc.body.textContent!, /not published device measurements/);
  assert.match(doc.body.textContent!, /does not run this offline extraction calculation/);
  const link = [...doc.querySelectorAll('a')].find((a) => a.textContent === 'wall-capture study')!;
  assert.match(
    link.href,
    /blob\/482624f9649ea7e60031fba3df0d725ebcb5865e\/docs\/reviews\/graduate-outlet-wall-20261130\/README.md$/,
  );
});

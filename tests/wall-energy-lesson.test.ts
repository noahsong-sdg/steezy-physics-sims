import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { understandingPage } from '../scripts/understanding-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';

test('the existing thermal tutorial explains boundary moments and separates heat from mechanical work', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md', 'utf8');
  const tutorial = numberedTutorials.find((item) => item.number === '03')!;
  const dom = new JSDOM(understandingPage(source, 'a'.repeat(40), tutorial));
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  assert.equal(doc.getElementById('wall-crossing-energy')?.tagName, 'H3');
  assert.equal(doc.getElementById('wall-work-and-heat')?.tagName, 'H3');
  for (const label of [
    'Incident particle flux from a local Maxwellian',
    'Laboratory energy flux and wall mechanical power per area',
    'Wall heat is thermal exchange plus tangential slip dissipation',
  ]) {
    assert.ok(doc.querySelector(`math[aria-label="${label}"]`), label);
  }
  const answer = [...doc.querySelectorAll('details')].find(
    (item) => item.querySelector('summary')?.textContent === 'Check the wall-energy prediction',
  )!;
  assert.ok(answer);
  assert.equal(answer.hasAttribute('open'), false);
  const values = [...answer.querySelectorAll<HTMLTableRowElement>('tbody tr')].map((row) =>
    Number.parseFloat(row.cells[1]!.textContent!),
  );
  const mass = 7 * 1.66053906892e-27,
    flux = 1e20,
    gasSpeed = 1000,
    wallSpeed = 500;
  const expected = [
    0.5 * mass * flux * (gasSpeed ** 2 - wallSpeed ** 2),
    wallSpeed * mass * flux * (gasSpeed - wallSpeed),
    0.5 * mass * flux * (gasSpeed - wallSpeed) ** 2,
  ];
  values.forEach((value, i) => assert.ok(Math.abs(value - expected[i]!) < 5e-6));
  assert.ok(Math.abs(values[0]! - values[1]! - values[2]!) < 1e-5);
  for (const phrase of [
    'Use density next to the wall',
    'not establish that the separator has a Maxwellian',
    'wall inventory changes',
    'not yet coupled to that model or the live thermal controls',
  ])
    assert.ok(doc.body.textContent?.includes(phrase));
  for (const evidence of [
    'graduate-wall-moments-20261130',
    'graduate-surface-thermal-20261130',
    'graduate-lithium-surface-data-20261129',
  ]) {
    assert.ok(doc.querySelector(`a[href*="${evidence}"]`));
  }
});

test('the thermal tutorial distinguishes numerical energy closure from kinetic applicability', (t) => {
  const source = readFileSync('docs/UNDERSTANDING-MASS-SPINNER-03.md', 'utf8');
  const tutorial = numberedTutorials.find((item) => item.number === '03')!;
  const dom = new JSDOM(understandingPage(source, 'a'.repeat(40), tutorial));
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  for (const id of ['rarefied-wall-loss', 'ballistic-wall-prediction'])
    assert.equal(doc.getElementById(id)?.tagName, 'H3');
  assert.ok(
    doc.querySelector('math[aria-label="Collisionless time and fixed Maxwellian comparison"]'),
  );
  for (const title of ['Check the rarefaction prediction', 'Check the collisionless prediction']) {
    const answer = [...doc.querySelectorAll('details')].find(
      (item) => item.querySelector('summary')?.textContent === title,
    )!;
    assert.ok(answer);
    assert.equal(answer.hasAttribute('open'), false);
  }
  const answer = [...doc.querySelectorAll('details')].find(
    (item) => item.querySelector('summary')?.textContent === 'Check the collisionless prediction',
  )!;
  const rows = answer.querySelectorAll('tbody tr');
  const box = Number.parseFloat(rows[1]!.children[1]!.textContent!) / 100;
  assert.ok(Math.abs(box - Math.exp((-(2 + 2 / (20 / 3)) * 2) / Math.sqrt(2 * Math.PI))) < 5e-7);
  assert.equal(Number.parseFloat(rows[0]!.children[1]!.textContent!), 8.4339);
  for (const phrase of [
    'increases by a factor of 100',
    'not a measured separator state',
    'not yet coupled to the live thermal controls',
    'does not establish independent learner mastery',
    'same initial loss slope',
  ])
    assert.ok(doc.body.textContent?.includes(phrase), phrase);
  for (const evidence of [
    'graduate-wall-operating-20261130',
    'graduate-ballistic-wall-20261130',
    'jpfr2006_07-217.pdf',
    '1.556019.pdf',
  ]) {
    assert.ok(doc.querySelector(`a[href*="${evidence}"]`));
  }
});

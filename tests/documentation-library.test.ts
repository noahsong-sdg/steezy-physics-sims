import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { documentationPage, studiesPage } from '../scripts/documentation-page.mjs';
test('the library separates general documentation from three rendered machine entries', () => {
  const doc = new JSDOM(documentationPage()).window.document;
  assert.equal(doc.querySelectorAll('main>section').length, 2);
  assert.equal(doc.querySelectorAll('.documentation-links>a').length, 3);
  assert.deepEqual(
    [...doc.querySelectorAll('.model-library h3')].map((x) => x.textContent),
    ['Marathon centrifuge', 'Marathon beam reactor', 'Antares'],
  );
  for (const img of doc.querySelectorAll('img')) {
    assert.ok(img.alt);
    assert.ok(existsSync(`web-assets${img.getAttribute('src')}`));
  }
  assert.equal(
    doc.querySelectorAll('canvas,iframe,table,#project-practice,#project-route').length,
    0,
  );
  assert.equal(
    doc.querySelectorAll(
      'main a[href*="level=1"],main a[href*="level=3"],main a[href*="level=4"],main a[href="/laurelin.html"]',
    ).length,
    0,
  );
  assert.ok(doc.querySelector('footer a[href="/studies.html"]'));
  for (const link of doc.querySelectorAll('.model-library nav a'))
    assert.equal(link.getAttribute('target'), null, 'reading links preserve an embedded simulator');
  assert.equal(
    doc.querySelector('.model-preview')!.getAttribute('target'),
    '_top',
    'model links open the full workspace',
  );
});
test('supporting studies retain specialist destinations and existing assessment anchors', () => {
  const doc = new JSDOM(studiesPage()).window.document;
  for (const href of [
    '/?level=2&machine=blanket',
    '/laurelin.html',
    '/?level=1',
    '/?level=3#method-guide',
    '/?level=4',
  ])
    assert.ok(
      [...doc.querySelectorAll('a')].some((a) => a.getAttribute('href') === href),
      href,
    );
  assert.equal(doc.querySelectorAll('#project-route tbody tr').length, 8);
  assert.ok(doc.getElementById('project-practice'));
  assert.ok(doc.getElementById('tutorials'));
});

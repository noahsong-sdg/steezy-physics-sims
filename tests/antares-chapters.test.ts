import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { ANTARES_COMPONENTS, lessonValue } from '../src/antares-lessons.js';
import {
  reactorChapter,
  reactorChoice,
  acceleratorChapter,
  acceleratorChoice,
  REACTOR_CHAPTERS,
  materialsTransportReading,
} from '../src/antares-chapters.js';
import { ACCELERATOR_CONCEPTS } from '../src/antares-accelerator.js';

test('every chapter leads from a physical problem through mathematics and an example to an experiment', () => {
  for (const topic of [...ANTARES_COMPONENTS, ...ACCELERATOR_CONCEPTS]) {
    const reactor = topic.id in REACTOR_CHAPTERS;
    const dom = new JSDOM(
      reactor
        ? reactorChapter(topic.id as keyof typeof REACTOR_CHAPTERS)
        : acceleratorChapter(topic.id as (typeof ACCELERATOR_CONCEPTS)[number]['id']),
    );
    const doc = dom.window.document,
      headings = [...doc.querySelectorAll('h3')].map((x) => x.textContent);
    assert.ok(doc.querySelector('body>p'));
    assert.ok(doc.querySelector('[data-antares-derivation]'));
    assert.ok(headings.indexOf('A worked example') < headings.indexOf('Test the relation'));
    for (const link of doc.querySelectorAll<HTMLAnchorElement>('a'))
      assert.match(link.getAttribute('href')!, /^#study-figure-[12]$/);
    const choice = reactor
      ? reactorChoice(topic.id as keyof typeof REACTOR_CHAPTERS)
      : acceleratorChoice(topic.id as (typeof ACCELERATOR_CONCEPTS)[number]['id']);
    assert.match(choice, /<h3>/);
    assert.ok(choice.length > 150);
    dom.window.close();
  }
});
test('worked reactor cases stay within the teaching domains and preserve their physical units', () => {
  for (const [id, c] of Object.entries(REACTOR_CHAPTERS))
    for (const x of c.cases)
      assert.ok(Number.isFinite(lessonValue(id as keyof typeof REACTOR_CHAPTERS, x)));
  assert.match(reactorChapter('core'), /= 0.2 K/);
  assert.match(reactorChapter('core'), /= 0.4 K/);
  assert.match(reactorChapter('pipes'), /= 125 mg\/s/);
  assert.match(reactorChapter('pipes'), /= 250 mg\/s/);
  assert.match(reactorChapter('cycle'), /66.67 %/);
  assert.match(reactorChapter('cycle'), /75 %/);
  assert.match(materialsTransportReading(), /assumed values, not the selected record/);
  assert.match(materialsTransportReading(), /Fit each path separately/);
});

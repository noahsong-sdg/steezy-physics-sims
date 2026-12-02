import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { documentationPage, studiesPage } from '../scripts/documentation-page.mjs';
import { numberedTutorials } from '../src/guide-topics.js';
import { readScenario } from '../src/scenario-state.js';

test('the library links primary tutorials and preserves deeper study tasks separately', (t) => {
  const library = new JSDOM(documentationPage()),
    studies = new JSDOM(studiesPage());
  t.after(() => {
    library.window.close();
    studies.window.close();
  });
  const doc = library.window.document,
    deep = studies.window.document;
  assert.equal(doc.querySelector('h1')!.textContent, 'Docs & tutorials');
  assert.equal(doc.querySelectorAll('main section').length, 2);
  assert.equal(doc.querySelector('.guide-contents,#project-route,#project-practice'), null);
  assert.ok(doc.querySelector('a[href="/studies.html"]'));
  for (const href of [
    '/start.html',
    '/guide.html',
    '/tutorial-03.html',
    '/tutorial-04.html',
    '/tutorial-07.html',
    '/guide.html#views',
    '/how-it-works.html',
    '/qualification.html',
  ])
    assert.ok(doc.querySelector(`main a[href="${href}"]`), href);
  assert.equal(deep.querySelectorAll('#project-route tbody tr').length, 8);
  for (const href of [
    '/antares-reactor.html',
    '/laurelin.html',
    '/smes.html',
    '/?level=4',
    '/?level=3#method-guide',
  ])
    assert.ok(
      deep.querySelector(`#project-route a[href="${href}"]`) ||
        deep.querySelector(`main a[href="${href}"]`),
      href,
    );
  assert.match(deep.querySelector('#project-route')!.textContent!, /independent reviewer/);
  for (const tutorial of numberedTutorials)
    assert.ok(deep.querySelector(`a[href="/tutorial-${tutorial.number}.html"]`));
  for (const href of ['/systems.html', '/equilibrium.html'])
    assert.ok(deep.querySelector(`main a[href="${href}"]`));
  for (const link of deep.querySelectorAll<HTMLAnchorElement>('.guide-contents a'))
    assert.ok(deep.getElementById(link.hash.slice(1)));
  for (const page of [doc, deep]) {
    assert.equal(page.querySelector('iframe,[data-guide-action],a[href^="/learn-"]'), null);
    assert.doesNotMatch(page.body.textContent!, /undefined/);
  }
});

test('the system overview separates model scope and provides valid simulator destinations', (t) => {
  const dom = new JSDOM(readFileSync('web-assets/systems.html', 'utf8'), {
    url: 'https://example.org/systems.html',
  });
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  for (const link of doc.querySelectorAll<HTMLAnchorElement>('nav a'))
    assert.ok(doc.querySelector(link.hash));
  const sections = [...doc.querySelectorAll('main section')];
  assert.equal(sections.length, 3);
  assert.match(sections[0]!.textContent!, /Separation does not make atoms or cause fusion/);
  assert.match(sections[1]!.textContent!, /does not show net electrical power production/);
  assert.match(sections[2]!.textContent!, /does not calculate a complete power plant/);
  const links = sections.map(
    (section) => section.querySelector<HTMLAnchorElement>('a[target="_top"]')!,
  );
  assert.equal(new URL(links[0]!.href).search, '?level=2');
  assert.equal(new URL(links[1]!.href).searchParams.get('try'), 'beamSource');
  assert.equal(new URL(links[1]!.href).searchParams.get('level'), '2');
  const power = readScenario(new URL(links[2]!.href).search);
  assert.equal(power.invalid, false);
  assert.equal(power.scenario?.controls['marathon-apparatus'], 'blanket');
  for (const section of sections)
    assert.ok(section.querySelector('a[href^="https://www.marathonfusion.com/"]'));
  for (const p of doc.querySelectorAll('main p'))
    for (const sentence of p.textContent!.split(/[.!?]\s|[.!?]$/).filter(Boolean))
      assert.ok(sentence.trim().split(/\s+/).length <= 25, sentence);
});

test('retired reader URLs redirect to relevant retained content, including extensionless shared URLs', () => {
  const rules = readFileSync('web-assets/_redirects', 'utf8')
    .split('\n')
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split(/\s+/));
  const targets = {
    controls: '/start.html#current',
    transport: '/guide.html#collection',
    thermal: '/tutorial-03.html#flow',
    beam: '/?level=2&try=beamSource',
    collection: '/tutorial-04.html#sample',
    evidence: '/tutorial-06.html#questions',
  };
  assert.equal(rules.length, 12);
  assert.equal(new Set(rules.map((rule) => rule[0])).size, rules.length);
  for (const [name, target] of Object.entries(targets))
    for (const suffix of ['.html', ''])
      assert.deepEqual(
        rules.find((rule) => rule[0] === `/learn-${name}${suffix}`),
        [`/learn-${name}${suffix}`, target, '301'],
      );
});

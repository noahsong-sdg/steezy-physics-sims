import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import {
  antaresPage,
  legacyAntaresDestination,
  ANTARES_NOTE,
  addAntaresHeading,
  mountAntaresWorkspace,
} from '../src/antares-workspace.js';
import {
  LESSON_MATH,
  LESSON_GOALS,
  lessonCalculation,
  CYCLE_PARTS,
} from '../src/antares-equations.js';
import { ANTARES_COMPONENTS } from '../src/antares-lessons.js';
import { buildAntaresAssembly } from '../src/antares-scene.js';
import { buildAcceleratorBeamline } from '../src/antares-accelerator-scene.js';
test('separate subjects preserve old lesson destinations and clean production paths', () => {
  for (const page of ['reactor', 'materials', 'accelerator'])
    for (const ext of ['', '.html']) assert.equal(antaresPage(`/antares-${page}${ext}`), page);
  assert.equal(antaresPage('/antares.html'), 'index');
  assert.equal(legacyAntaresDestination(''), null);
  for (const id of [
    'material-investigation',
    'transport-lesson',
    'vacancy-lesson',
    'atomic-panel',
    'thermal-tradeoff',
  ])
    assert.equal(legacyAntaresDestination(`#${id}`), `/antares-materials.html#${id}`);
  assert.equal(
    legacyAntaresDestination('#accelerator-foundations'),
    '/antares-accelerator.html#accelerator-foundations',
  );
  assert.equal(
    legacyAntaresDestination('#component-lesson'),
    '/antares-reactor.html#component-lesson',
  );
});
test('each plotted reactor model defines an equation, units, and a current calculation', () => {
  for (const component of ANTARES_COMPONENTS) {
    assert.ok(LESSON_GOALS[component.id]);
    assert.match(LESSON_MATH[component.id].equation, /=/);
    assert.ok(LESSON_MATH[component.id].terms.length > 30);
    assert.match(lessonCalculation(component.id, component.value), / = /);
  }
  assert.match(lessonCalculation('cycle', 900), /66.67 %/);
  assert.match(lessonCalculation('pipes', 500), /125 mg\/s/);
});
test('cycle text colors refer to separate model parts and reset when another component is selected', () => {
  const model = buildAntaresAssembly();
  model.select('cycle');
  for (const part of CYCLE_PARTS) {
    const meshes = model.picks.filter((mesh) => mesh.userData.cyclePart === part.id);
    assert.ok(meshes.length);
    model.highlightCycle(part.id);
    assert.ok(meshes.every((mesh) => mesh.material.emissive.getHex() > 0));
  }
  model.select('shield');
  assert.ok(
    model.picks
      .filter((mesh) => mesh.userData.cyclePart)
      .every((mesh) => mesh.material.emissive.getHex() === 0),
  );
});
test('accelerator teaching hardware has pickable field, vacuum, and magnetic regions', () => {
  const model = buildAcceleratorBeamline();
  for (const id of ['electric', 'vacuum', 'magnetic'] as const) {
    assert.ok(model.groups.get(id)!.children.length >= 10);
    model.select(id);
    for (const mesh of model.picks)
      assert.equal(mesh.material.emissive.getHex() > 0, mesh.userData.concept === id);
  }
  assert.equal(model.root.getObjectByName('illustrative-beam-axis')!.userData.concept, undefined);
});
test('reactor workspace keeps model, calculation and reading together without progress furniture', () => {
  const dom = new JSDOM(readFileSync('antares.html', 'utf8'), {
      url: 'https://example.test/antares-reactor.html',
      pretendToBeVisual: true,
    }),
    prior = globalThis.document,
    priorLocation = globalThis.location;
  Object.assign(globalThis, { document: dom.window.document, location: dom.window.location });
  try {
    const panels = mountAntaresWorkspace('reactor');
    assert.ok(panels.model.querySelector('#antares-scene'));
    assert.ok(panels.plots.querySelector('#lesson-equation'));
    assert.ok(panels.reading.querySelector('#purpose'));
    assert.equal(dom.window.document.querySelectorAll('.project-note').length, 0);
    assert.equal(
      dom.window.document.querySelectorAll('.eyebrow,#onboarding-host,#assembly').length,
      0,
    );
  } finally {
    Object.assign(globalThis, { document: prior, location: priorLocation });
    dom.window.close();
  }
});

test('material plots reserve space for large axis labels without changing data coordinates', () => {
  const dom = new JSDOM(readFileSync('antares.html', 'utf8'), {
      url: 'https://example.test/antares-materials.html',
      pretendToBeVisual: true,
    }),
    prior = globalThis.document,
    priorLocation = globalThis.location;
  dom.window.document
    .querySelector('main')!
    .insertAdjacentHTML(
      'beforeend',
      '<svg id="transport-profile" viewBox="0 0 520 250"></svg><svg id="transport-energy" viewBox="0 0 520 250"></svg>',
    );
  Object.assign(globalThis, { document: dom.window.document, location: dom.window.location });
  try {
    const panels = mountAntaresWorkspace('materials');
    for (const id of ['transport-profile', 'transport-energy'])
      assert.equal(panels.plots.querySelector(`#${id}`)!.getAttribute('viewBox'), '-12 0 532 250');
  } finally {
    Object.assign(globalThis, { document: prior, location: priorLocation });
    dom.window.close();
  }
});

test('the supplied note appears on the overview only', () => {
  for (const path of [
    '/antares.html',
    '/antares-reactor.html',
    '/antares-materials.html',
    '/antares-accelerator.html',
  ]) {
    const dom = new JSDOM('<main><div class="intro"><h1></h1></div></main>', {
        url: 'https://example.test' + path,
      }),
      prior = globalThis.document,
      priorLocation = globalThis.location;
    Object.assign(globalThis, { document: dom.window.document, location: dom.window.location });
    try {
      addAntaresHeading('Antares');
      assert.equal(
        dom.window.document.querySelectorAll('.project-note').length,
        path === '/antares.html' ? 1 : 0,
      );
      if (path === '/antares.html')
        assert.equal(dom.window.document.querySelector('.project-note')!.textContent, ANTARES_NOTE);
    } finally {
      Object.assign(globalThis, { document: prior, location: priorLocation });
      dom.window.close();
    }
  }
});

import test from 'node:test';
import * as T from 'three';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  ANTARES_LEARNING_PATH,
  ANTARES_FLOW,
  TRISO_LAYERS,
  flowFrame,
  learningNeighbor,
} from '../src/antares-learning.js';
import { buildAntaresAssembly } from '../src/antares-scene.js';
test('broad reactor and accelerator foundations precede the focused materials lesson', () => {
  const document = new JSDOM(readFileSync(new URL('../antares.html', import.meta.url), 'utf8'))
    .window.document;
  const sections = [...document.querySelectorAll('main > section')];
  const reactor = document.querySelector('.workbench')!,
    accelerator = document.querySelector('.accelerator-intro')!,
    material = document.querySelector('.material-path')!;
  assert.ok(sections.indexOf(reactor) < sections.indexOf(accelerator));
  assert.ok(sections.indexOf(accelerator) < sections.indexOf(material));
  const ordered = [
    ...document.querySelectorAll(
      '#accelerator-foundations,#foundation-checkpoint-host,#material-foundations,#thermal-host',
    ),
  ].map((node) => node.id);
  assert.deepEqual(ordered, ['accelerator-foundations', 'material-foundations', 'thermal-host']);
  assert.equal(document.querySelector('.eyebrow'), null);
});
test('guided route visits each component once and stops at its endpoints', () => {
  assert.equal(new Set(ANTARES_LEARNING_PATH).size, 7);
  assert.equal(learningNeighbor('core', -1), null);
  assert.equal(learningNeighbor('shield', 1), null);
  for (let i = 0; i < 6; i++)
    assert.equal(learningNeighbor(ANTARES_LEARNING_PATH[i], 1), ANTARES_LEARNING_PATH[i + 1]);
});
test('flow has explicit start and end with valid phase-local coordinates', () => {
  assert.equal(flowFrame(0).id, 'core');
  assert.equal(flowFrame(1).id, 'power');
  assert.equal(flowFrame(1).local, 1);
  for (let i = 0; i < 1001; i++) {
    const f = flowFrame(i / 1000);
    assert.ok(f.local >= 0 && f.local <= 1);
    assert.equal(f.id, ANTARES_FLOW[f.index].id);
  }
  for (const p of [NaN, Infinity, -0.1, 1.1]) assert.throws(() => flowFrame(p), RangeError);
});
test('all rendered layers can be selected and explanatory flow stays out of particle mode', () => {
  const model = buildAntaresAssembly();
  for (let i = 0; i < TRISO_LAYERS.length; i++) {
    model.selectLayer(TRISO_LAYERS[i].id);
    for (let j = 0; j < TRISO_LAYERS.length; j++)
      for (const mesh of model.layerMeshes[j])
        assert.equal(mesh.material.emissive.getHex() !== 0, i === j);
  }
  model.showFlow(0.5, true);
  const flow = model.root.children.at(-1)!;
  assert.ok(flow.visible);
  model.view('particle', false, true);
  assert.ok(!flow.visible);
  model.showFlow(0.5, false);
  assert.ok(!flow.visible);
});
test('every pickable surface has an explicit component or layer identity', () => {
  const model = buildAntaresAssembly();
  for (const mesh of model.picks) assert.ok(model.componentIds.has(mesh));
  for (const [i, meshes] of model.layerMeshes.entries())
    for (const mesh of meshes) assert.equal(model.layerIds.get(mesh), TRISO_LAYERS[i].id);
  model.view('assembly', false, true);
  const shield = model.groups.get('shield')!;
  model.root.updateMatrixWorld(true);
  const ray = new T.Raycaster(new T.Vector3(4, 3, 0), new T.Vector3(-0.8, -0.6, 0), 0, 5);
  assert.equal(
    ray.intersectObjects(shield.children.filter((child) => child.visible)).length,
    0,
    'The inspection side must expose the interior.',
  );
  model.view('assembly', false, false);
  assert.ok(
    ray.intersectObjects(shield.children.filter((child) => child.visible)).length > 0,
    'The closed cover must block the same sightline.',
  );
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createApparatusStudio } from '../src/apparatus-studio.js';

test('studio uses three reusable reflection cards and releases GPU resources', () => {
  const studio = createApparatusStudio();
  assert.equal((studio.scene.background as THREE.Color).getHex(), 0);
  const cards = studio.scene.children as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  assert.equal(cards.length, 3);
  assert.equal(new Set(cards.map((card) => card.geometry)).size, 1);
  let geometryDisposed = 0,
    materialsDisposed = 0;
  cards[0]!.geometry.addEventListener('dispose', () => geometryDisposed++);
  for (const card of cards) {
    assert.equal(card.material.map, null);
    assert.equal(card.material.toneMapped, false);
    assert.ok(Math.max(...card.material.color.toArray()) > 1);
    card.material.addEventListener('dispose', () => materialsDisposed++);
  }
  studio.dispose();
  assert.equal(geometryDisposed, 1);
  assert.equal(materialsDisposed, 3);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('compact playground keeps the four original controls, labels and integration mounts', () => {
  const html = readFileSync('index.html', 'utf8');
  for (const id of ['field', 'voltage', 'energy', 'play-mass-b']) {
    assert.equal([...html.matchAll(new RegExp(`id="${id}"`, 'g'))].length, 1);
    assert.match(html, new RegExp(`for="${id}"`));
  }
  for (const id of ['separator-inspector', 'fusion-inspector', 'neutron-geometry', 'replay-retry'])
    assert.equal([...html.matchAll(new RegExp(`id="${id}"`, 'g'))].length, 1);
  assert.match(html, /<details><summary>[^<]+<\/summary><div id="fusion-assumption-controls"/);
  for (const target of ['workspace', 'live-plots', 'method-guide', 'failure-lab', 'model']) {
    // Every visible section link must retain its actual destination.
    if (html.includes(`href="#${target}"`)) assert.ok(html.includes(`id="${target}"`));
  }
});

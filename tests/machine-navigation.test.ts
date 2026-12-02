import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountMachineNavigation, STUDY_MACHINES } from '../src/machine-navigation.js';
test('the primary machine selector preserves direct study state without accumulating studies', () => {
  const dom = new JSDOM('<nav></nav>'),
    host = dom.window.document.querySelector('nav')!,
    chosen: string[] = [];
  const navigation = mountMachineNavigation(host, 'antares', (id) => chosen.push(id));
  const select = host.querySelector('select')!;
  assert.equal(select.getAttribute('aria-label'), 'Select a machine');
  assert.equal(select.value, 'antares');
  assert.deepEqual(
    [...select.options].filter((option) => !option.hidden).map((option) => option.value),
    ['centrifuge', 'source', 'antares'],
  );
  select.value = 'source';
  select.dispatchEvent(new dom.window.Event('change'));
  assert.deepEqual(chosen, ['source']);
  navigation.select('laurelin');
  assert.equal(select.value, 'laurelin');
  navigation.select('centrifuge');
  assert.equal(select.value, 'centrifuge');
  assert.equal(select.querySelector<HTMLOptionElement>('option[value=laurelin]')!.hidden, true);
  assert.deepEqual(chosen, ['source']);
  for (const machine of STUDY_MACHINES)
    assert.equal(new URL(machine.href, 'https://example.org').origin, 'https://example.org');
  dom.window.close();
});
test('the document library starts with an explicit machine prompt', () => {
  const dom = new JSDOM('<nav></nav>'),
    host = dom.window.document.querySelector('nav')!;
  mountMachineNavigation(host, '');
  const select = host.querySelector('select')!;
  assert.ok(host.querySelector('a[href="/studies.html"]'));
  assert.equal(select.value, '');
  assert.equal(select.options[0].textContent, 'Select a machine');
  assert.equal(select.options[0].disabled, true);
  dom.window.close();
});

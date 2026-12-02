import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { readSicTransport, readSicVacancyTransport } from '../src/antares-transport.js';
import { mountTransportLesson, transportWorkedCalculation } from '../src/antares-transport-ui.js';
import { mountMaterialWorkshop } from '../src/antares-material-workshop.js';
const raw = (name: string) =>
  JSON.parse(readFileSync(new URL(`../web-assets/data/${name}`, import.meta.url), 'utf8'));
const names = [
  'antares-sic-transport.json',
  'antares-sic-transport-l12-carbon-vacancy-1920ps.json',
  'antares-sic-transport-l24-fixed-width-480ps.json',
];
test('worked SI calculation reproduces both recorded branches rather than averaging gradients', () => {
  for (const name of names) {
    const data = name.includes('vacancy')
      ? readSicVacancyTransport(raw(name))
      : readSicTransport(raw(name));
    const c = transportWorkedCalculation(data);
    assert.ok(
      Math.abs(
        c.areaM2 - data.parameters.box_lengths_A[0] * data.parameters.box_lengths_A[1] * 1e-20,
      ) < 1e-30,
    );
    c.branches.forEach((branch, i) =>
      assert.ok(
        Math.abs(branch.conductivity! - data.analysis.result.branches[i].conductivity_W_per_mK!) <
          1e-9,
      ),
    );
    assert.ok(
      Math.abs(
        c.branches.reduce((sum, b) => sum + b.conductivity! / 2, 0) -
          data.analysis.result.conductivity_W_per_mK!,
      ) < 1e-9,
    );
  }
});
test('selected calculation refreshes and hides stale terms during failed downloads', async () => {
  const dom = new JSDOM('<section class="material-path"></section>', { url: 'http://localhost' });
  const savedDocument = globalThis.document,
    savedFetch = globalThis.fetch;
  globalThis.document = dom.window.document;
  let fail = false;
  globalThis.fetch = async (input) => {
    if (fail) throw new Error('offline');
    return { ok: true, json: async () => raw(String(input).split('/').at(-1)!) } as Response;
  };
  try {
    await mountTransportLesson();
    const plotPanel = dom.window.document.createElement('aside');
    dom.window.document.body.append(plotPanel);
    for (const id of [
      'transport-profile',
      'transport-energy',
      'transport-status',
      'transport-parameters',
    ])
      plotPanel.append(dom.window.document.getElementById(id)!);
    const select = dom.window.document.querySelector<HTMLSelectElement>('#transport-select')!;
    const terms = dom.window.document.querySelector('#transport-worked-terms')!;
    assert.match(terms.textContent!, /4\.562/);
    const change = async (value: string) => {
      select.value = value;
      select.dispatchEvent(new dom.window.Event('change'));
      await new Promise((resolve) => setImmediate(resolve));
    };
    await change('l12vacancy1920');
    assert.match(terms.textContent!, /4\.386/);
    assert.ok(plotPanel.querySelector('#transport-profile .curve'));
    assert.match(plotPanel.querySelector('#transport-parameters')!.textContent!, /863 atoms/);
    await change('l24extended');
    assert.match(terms.textContent!, /Mean κ/);
    assert.doesNotMatch(terms.textContent!, /Mean κ = \(κ1 \+ κ2\)\/2 = 4\.386/);
    fail = true;
    select.value = 'l12';
    select.dispatchEvent(new dom.window.Event('change'));
    assert.equal(terms.textContent, '');
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(dom.window.document.querySelector<HTMLElement>('#transport-record')!.hidden, true);
    fail = false;
    await change('l12');
    assert.match(terms.textContent!, /4\.562/);
    assert.match(
      dom.window.document.querySelector('#transport-verdict')!.textContent!,
      /screens failed/,
    );
  } finally {
    globalThis.document = savedDocument;
    globalThis.fetch = savedFetch;
    dom.window.close();
  }
});
test('qualification names both independent assumed ranges', () => {
  const dom = new JSDOM('<main></main>');
  const workshop = mountMaterialWorkshop(dom.window.document.querySelector('main')!);
  assert.match(workshop.textContent!, /T = 2E\(kin\)\/\(f kB\)/);
  assert.match(
    workshop.textContent!,
    /One small sample does not show that the atoms are at equilibrium/,
  );
  assert.ok(Math.abs((2 * 0.38778) / (6 * 8.617333262e-5) - 1500) < 0.02);
  assert.match(workshop.textContent!, /40–60 W\/\(m K\)/);
  assert.match(workshop.textContent!, /does not come from this assumed 25–45/);
  dom.window.close();
});

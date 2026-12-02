import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { ANTARES_COMPONENTS, lessonValue } from '../src/antares-lessons.js';
import { ANTARES_PROCESSES } from '../src/antares-processes.js';
import { mountProcessLesson } from '../src/antares-processes-ui.js';
test('every component has two valid comparison cases and three process stages', () => {
  for (const component of ANTARES_COMPONENTS) {
    const process = ANTARES_PROCESSES[component.id];
    assert.equal(process.steps.length, 3);
    assert.equal(process.path.length, 3);
    assert.notEqual(
      lessonValue(component.id, process.cases[0]),
      lessonValue(component.id, process.cases[1]),
    );
    for (const value of process.cases) assert.ok(value >= component.min && value <= component.max);
  }
  assert.equal(ANTARES_PROCESSES.power.path[0], 'Electrical power from the generator');
  assert.equal(lessonValue('core', 25) / lessonValue('core', 100), 4);
  assert.equal(lessonValue('pipes', 1000) / lessonValue('pipes', 250), 4);
  assert.equal(lessonValue('exchanger', 0.01) / lessonValue('exchanger', 0.002), 5);
});
test('case buttons change the real control through the parent callback and report that model output', () => {
  const dom = new JSDOM('<main></main>');
  const host = dom.window.document.querySelector('main')!;
  const calls: number[] = [];
  const tutorial = mountProcessLesson(host, (value) => calls.push(value));
  tutorial.select('pipes');
  host.querySelector<HTMLButtonElement>('[data-process-case="1"]')!.click();
  assert.deepEqual(calls, [1000]);
  assert.match(host.querySelector('output')!.textContent!, /Vapor flow \/ mg\/s: 250/);
  tutorial.update(500);
  assert.match(host.querySelector('output')!.textContent!, /Vapor flow \/ mg\/s: 125/);
  assert.deepEqual(calls, [1000]);
});
test('component changes reset progressive teaching and cannot leave the previous component case active', () => {
  const dom = new JSDOM('<main></main>');
  const host = dom.window.document.querySelector('main')!;
  const calls: number[] = [];
  const tutorial = mountProcessLesson(host, (value) => calls.push(value));
  host.querySelector<HTMLButtonElement>('[data-process-step="2"]')!.click();
  assert.equal(dom.window.document.activeElement?.getAttribute('data-process-step'), '2');
  assert.match(host.querySelector('[data-process-reading]')!.textContent!, /uniform slab/);
  tutorial.select('drums', 1);
  assert.equal(host.querySelector('[data-process-step="0"]')!.getAttribute('aria-pressed'), 'true');
  assert.match(host.querySelector('[data-process-reading]')!.textContent!, /multiplication factor/);
  host.querySelector<HTMLButtonElement>('[data-process-case="0"]')!.click();
  assert.deepEqual(calls, [0.995]);
  assert.throws(() => tutorial.update(5), RangeError);
});

test('both prescribed cases reveal retained results without replacing the current control or earning credit', () => {
  const dom = new JSDOM('<main></main>');
  try {
    const host = dom.window.document.querySelector('main')!,
      calls: number[] = [],
      checks: unknown[] = [];
    dom.window.document.addEventListener('antares-learning-check', (event) => checks.push(event));
    const tutorial = mountProcessLesson(host, (value) => calls.push(value));
    tutorial.select('pipes');
    const pair = () => host.querySelector<HTMLElement>('[data-process-pair]')!;
    assert.equal(pair().hidden, true);
    assert.match(
      host.textContent!,
      /Each component experiment operates independently.*does not set the inputs of another component/,
    );
    host.querySelector<HTMLButtonElement>('[data-process-case="0"]')!.click();
    assert.equal(pair().hidden, true);
    assert.equal(
      host.querySelector('[data-process-case="0"]')!.getAttribute('aria-pressed'),
      'true',
    );
    host.querySelector<HTMLButtonElement>('[data-process-case="1"]')!.click();
    assert.equal(pair().hidden, false);
    assert.deepEqual(calls, [250, 1000]);
    assert.deepEqual(
      [...pair().querySelectorAll('tbody tr')].map((row) =>
        [...row.querySelectorAll('td')].map((cell) => cell.textContent),
      ),
      [
        ['250', '62.5'],
        ['1000', '250'],
      ],
    );
    assert.match(
      pair().textContent!,
      /four times the necessary vapor flow.*does not calculate the heat-pipe capacity/,
    );
    tutorial.update(500);
    assert.match(host.querySelector('output')!.textContent!, /Vapor flow \/ mg\/s: 125/);
    assert.equal(host.querySelector('[data-process-case][aria-pressed="true"]'), null);
    assert.equal(pair().hidden, false);
    assert.equal(calls.length, 2);
    host.querySelector<HTMLButtonElement>('[data-process-step="2"]')!.click();
    assert.equal(pair().hidden, false);
    tutorial.select('cycle');
    assert.equal(pair().hidden, true);
    tutorial.update(600);
    assert.equal(pair().hidden, true);
    tutorial.update(1000);
    assert.equal(pair().hidden, false);
    assert.deepEqual(
      [...pair().querySelectorAll('tbody tr')].map((row) => row.lastElementChild!.textContent),
      ['50', '70'],
    );
    assert.match(pair().textContent!, /20 percentage points.*not Brayton efficiencies/);
    assert.deepEqual(checks, []);
  } finally {
    dom.window.close();
  }
});

test('neutron prompt distinguishes growth, stability, and decay at fixed generation count', () => {
  const drums = ANTARES_COMPONENTS.find((component) => component.id === 'drums')!;
  assert.match(drums.question, /growth, stability, or decay/);
  assert.doesNotMatch(drums.question, /same multiplication factor/);
  const [decay, growth] = ANTARES_PROCESSES.drums.cases;
  assert.ok(lessonValue('drums', decay) < 1);
  assert.equal(lessonValue('drums', 1), 1);
  assert.ok(lessonValue('drums', growth) > 1);
});

test('heat-pipe lesson exposes distinct vapor drive and liquid return without changing the heat account', () => {
  const dom = new JSDOM('<main></main>');
  try {
    const host = dom.window.document.querySelector('main')!;
    const tutorial = mountProcessLesson(host, () => {});
    tutorial.select('pipes');
    assert.match(
      host.querySelector('[data-process-reading]')!.textContent!,
      /liquid-vapor equilibrium.*vapor pressure increases with temperature.*pressure difference moves vapor to the condenser/,
    );
    host.querySelector<HTMLButtonElement>('[data-process-step="1"]')!.click();
    assert.match(
      host.querySelector('[data-process-reading]')!.textContent!,
      /capillary pressure.*moves condensed liquid through the wick to the evaporator/,
    );
    assert.equal(lessonValue('pipes', 500), 125);
    host.querySelector<HTMLButtonElement>('[data-process-step="2"]')!.click();
    assert.match(
      host.querySelector('[data-process-reading]')!.textContent!,
      /no capillary, sonic, or boiling limit/,
    );
  } finally {
    dom.window.close();
  }
});

test('cycle mechanism conditions positive net work on ideal compression and expansion', () => {
  const dom = new JSDOM('<main></main>');
  try {
    const host = dom.window.document.querySelector('main')!;
    const tutorial = mountProcessLesson(host, () => {});
    tutorial.select('cycle');
    assert.match(
      host.querySelector('[data-process-reading]')!.textContent!,
      /Heat then increases.*ideal-gas example uses reversible compression and expansion.*same pressure ratio.*If the turbine-inlet temperature is more than the compressor-outlet temperature.*net shaft work.*cooler rejects/,
    );
    assert.equal(lessonValue('cycle', 600), 50);
    assert.equal(lessonValue('cycle', 1000), 70);
    host.querySelector<HTMLButtonElement>('[data-process-step="2"]')!.click();
    assert.match(
      host.querySelector('[data-process-reading]')!.textContent!,
      /upper bound.*Pressure ratio, component efficiencies.*pressure losses/,
    );
  } finally {
    dom.window.close();
  }
});

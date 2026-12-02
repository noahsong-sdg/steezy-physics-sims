import { openAntaresComponent } from './antares-course.js';
import { selectTransportRecord } from './antares-record-ready.js';
import { test, expect } from '@playwright/test';
test('reactor components and retained cases remain connected', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-reactor.html');
  await page.locator('#save-case').click();
  await page.locator('#lesson-input').fill('100');
  await expect(page.locator('#lesson-result')).toHaveText('0.1');
  await expect(page.locator('#comparison')).toContainText('Kept: 50');
  for (const id of ['core', 'drums', 'pipes', 'exchanger', 'cycle', 'power', 'shield'])
    await openAntaresComponent(page, id);
  await page.locator('#exploded').check();
  await page.locator('#cutaway').uncheck();
  await page.locator('#home').click();
  await page.locator('#antares-scene').focus();
  await page.keyboard.press('ArrowLeft');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
test('explanatory playback selects the corresponding component and pauses', async ({ page }) => {
  await page.goto('/antares-reactor.html');
  await openAntaresComponent(page, 'drums');
  await page.locator('#reactor-sequence>summary').click();
  await page.locator('#flow-position').fill('0.5');
  await expect(page.locator('#flow-title')).toHaveText('Heat the nitrogen');
  await expect(page.locator('#reactor-component')).toHaveValue('exchanger');
  await page.locator('#flow-play').click();
  await expect
    .poll(async () => Number(await page.locator('#flow-position').inputValue()))
    .toBeGreaterThan(0.5);
  await page.locator('#flow-play').click();
  const paused = await page.locator('#flow-position').inputValue();
  await openAntaresComponent(page, 'pipes');
  await expect(page.locator('#flow-position')).toHaveValue(paused);
});

test('recorded atomic snapshots expose the failed numerical screen and remain inspectable', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.request.get('/data/antares-sic-pilot.json');
  expect(response.ok()).toBe(true);
  expect((await response.json()).kind).toBe('sic-stability-pilot-v1');
  await page.goto('/antares-materials.html');
  await expect(page.locator('#open-atoms')).toBeEnabled();
  await page.locator('#open-atoms').click();
  await expect(page.locator('#scale-note')).toContainText('Recorded SiC positions');
  await expect(page.locator('#atomic-status')).toContainText('Stability screen failed.');
  await expect(page.locator('#flow-play')).toBeDisabled();
  await page.locator('#atomic-position').fill('100');
  await page.locator('#atomic-position').dispatchEvent('input');
  await expect(page.locator('#atomic-time')).toContainText('30 ps / 30 ps');
  await page.locator('#atomic-play').click();
  await expect(page.locator('#atomic-play')).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(async () => Number(await page.locator('#atomic-position').inputValue()))
    .toBeGreaterThan(1);
  await page.locator('#atomic-play').click();
  await page.locator('#open-atoms').click();
  await page
    .locator('.visual')
    .screenshot({ path: `output/antares/atoms-${test.info().project.name}.png` });
  await page.locator('[data-layer="sic"]').click();
  await expect(page.locator('#antares-scene')).toHaveAttribute('aria-label', /^Generic TRISO/);
  await expect(page.locator('#atomic-play')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('accelerator foundations connect charge state, teaching plots, and source limits', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-accelerator.html');
  await page.locator('#accelerator-input').fill('2');
  await page.locator('#accelerator-input').dispatchEvent('input');
  await expect(page.locator('#accelerator-result')).toHaveText('2');
  await page.locator('#accelerator-neutral').check();
  await expect(page.locator('#accelerator-result')).toHaveText('0');
  await page.locator('[data-accelerator="vacuum"]').click();
  await expect(page.locator('#accelerator-neutral')).toBeDisabled();
  await expect(page.locator('#accelerator-result')).toHaveText('0.1353');
  await page.locator('[data-accelerator="magnetic"]').click();
  await expect(page.locator('#accelerator-result')).toHaveText('0');
  await page.locator('#accelerator-neutral').uncheck();
  await expect(page.locator('#accelerator-result')).toHaveText('2');
  await expect(page.locator('#accelerator-limit')).toContainText('not a calculated trajectory');
  await page
    .locator('.accelerator-intro')
    .screenshot({ path: `output/antares/accelerator-${test.info().project.name}.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('atomic playback advances and pauses while render callbacks are stopped', async ({ page }) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.goto('/antares-materials.html');
  await expect(page.locator('#open-atoms')).toBeEnabled();
  await page.locator('#open-atoms').click();
  await page.locator('#atomic-play').click();
  await expect
    .poll(async () => Number(await page.locator('#atomic-position').inputValue()))
    .toBeGreaterThan(1);
  await page.locator('#atomic-play').click();
  const paused = await page.locator('#atomic-position').inputValue();
  await page.waitForTimeout(300);
  await expect(page.locator('#atomic-position')).toHaveValue(paused);
});

test('transport profiles expose failed screens and preserve the atom-view context', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.request.get('/data/antares-sic-transport.json');
  expect(response.ok()).toBe(true);
  expect((await response.json()).kind).toBe('sic-transport-pilot-v1');
  await page.goto('/antares-materials.html');
  await expect(page.locator('#transport-status')).toContainText('transport screens failed');
  const sections = await page
    .locator('.study-reading > *')
    .evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(sections.indexOf('material-foundations')).toBeLessThan(
    sections.indexOf('transport-lesson'),
  );
  await expect(page.locator('.study-plots #transport-profile')).toBeVisible();
  await expect(page.locator('#transport-verdict')).toContainText('4 declared screens failed');
  await expect(page.locator('#transport-failures li')).toHaveCount(4);
  await expect(page.locator('#transport-time')).toContainText('Full average');
  await expect(page.locator('#transport-profile .transport-fit')).toHaveCount(2);
  await page.locator('#transport-average').uncheck();
  await page.locator('#transport-window').fill('39');
  await page.locator('#transport-window').dispatchEvent('input');
  await expect(page.locator('#transport-time')).toHaveText('29.25–30 ps measurement window');
  await expect(page.locator('#transport-profile .transport-fit')).toHaveCount(0);
  await page.locator('#transport-average').check();
  await expect(page.locator('#transport-profile .transport-fit')).toHaveCount(2);
  await expect(page.locator('#transport-diagnostic')).toContainText('4.562');
  await expect(page.locator('#transport-conductance')).toContainText('1.173 GW/(m² K)');
  await selectTransportRecord(page, 'l12long', 'antares-sic-transport-l12-long.json');
  await expect(page.locator('#transport-verdict')).toContainText('1 declared screen failed');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Agreement between measurement halves',
  ]);
  await expect(page.locator('#transport-parameters')).toContainText('120 ps measurement');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–120 ps');
  await expect(page.locator('#transport-window')).toHaveAttribute('max', '159');
  await expect(page.locator('#transport-halves')).toContainText(
    'First 60 ps: 3.173 W/(m K). Second half: 4.355 W/(m K).',
  );
  await expect(page.locator('#transport-halves')).toContainText('31.4%');
  await expect(page.locator('#transport-halves')).toContainText('less than 20%');
  await page.getByText('Inspect the inputs in each measurement half', { exact: true }).click();
  await expect(page.locator('#transport-half-inputs li')).toHaveCount(2);
  await expect(page.locator('#transport-half-profiles')).toBeVisible();
  await expect(page.locator('#transport-half-profiles path.curve')).toHaveAttribute('d', /^M/);
  await expect(page.locator('#transport-half-profiles path.transport-cold')).toHaveAttribute(
    'stroke-dasharray',
    '6 4',
  );
  await page.locator('#transport-half-profiles').screenshot({
    path: `output/antares/transport-half-profiles-${test.info().project.name}.png`,
    scale: 'css',
  });
  await expect(page.locator('#transport-half-inputs')).toContainText(
    'First half: average reservoir power 3.711 eV/ps',
  );
  await expect(page.locator('#transport-half-inputs')).toContainText(
    'Second half: average reservoir power 5.062 eV/ps',
  );
  await expect(page.locator('#transport-half-inputs')).toContainText(
    'interior gradients -4.871 and 5.857 K/Å',
  );
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-long.json',
  );
  await page.locator('.transport-lesson').screenshot({
    path: `output/antares/transport-long-${test.info().project.name}.png`,
    scale: 'css',
  });
  await page.locator('#transport-average').uncheck();
  await page.locator('#transport-window').fill('159');
  await page.locator('#transport-window').dispatchEvent('input');
  await expect(page.locator('#transport-time')).toHaveText('119.25–120 ps measurement window');
  await selectTransportRecord(page, 'l24', 'antares-sic-transport-l24.json');
  await expect(page.locator('#transport-parameters')).toContainText('1728 atoms');
  await expect(page.locator('#transport-verdict')).toContainText('2 declared screens failed');
  await expect(page.locator('#transport-failures li')).toHaveCount(2);
  await expect(page.locator('#transport-conductance')).toContainText('1.262 GW/(m² K)');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l24.json',
  );
  await expect(page.locator('#transport-time')).toContainText('Full average');
  await expect(page.locator('#transport-window')).toHaveValue('0');
  await expect(page.locator('#transport-window')).toHaveAttribute('max', '39');
  await selectTransportRecord(page, 'l12', 'antares-sic-transport.json');
  await expect(page.locator('#transport-verdict')).toContainText('4 declared screens failed');
  await expect(page.locator('#transport-failures li')).toHaveCount(4);
  await expect(page.locator('#transport-checks li')).toHaveCount(15);
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport.json',
  );
  await page
    .locator('.transport-lesson')
    .screenshot({ path: `output/antares/transport-${test.info().project.name}.png`, scale: 'css' });
  await expect(page.locator('#open-atoms')).toBeEnabled();
  await page.locator('#transport-atoms').click();
  await expect(page.locator('#antares-scene')).toHaveAttribute('aria-label', /^Recorded SiC atoms/);
  await expect(page.locator('#atomic-status')).toContainText('Stability screen failed');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('a missing selected transport record cannot leave another cell result visible', async ({
  page,
}) => {
  await page.route('**/data/antares-sic-transport-l24.json', (route) =>
    route.fulfill({ status: 404, body: 'Missing record' }),
  );
  await page.goto('/antares-materials.html');
  await expect(page.locator('#transport-verdict')).toContainText('4 declared screens failed');
  await page.locator('#transport-select').selectOption('l24');
  await expect(page.locator('#transport-status')).toContainText(
    'selected transport record could not be loaded',
  );
  await expect(page.locator('#transport-record')).toBeHidden();
  await expect(page.locator('#transport-select')).toBeEnabled();
  await selectTransportRecord(page, 'l12', 'antares-sic-transport.json');
  await expect(page.locator('#transport-record')).toBeVisible();
  await expect(page.locator('#transport-checks li')).toHaveCount(15);
});

test('a vacancy record cannot inherit perfect-crystal labels or leave the prior result visible', async ({
  page,
}) => {
  await page.route('**/data/antares-sic-transport-l24.json', async (route) => {
    const response = await route.fetch(),
      data = await response.json();
    data.parameters.vacancy = { species: 'C', count: 1, original_lattice_sites: 1728 };
    await route.fulfill({ response, json: data });
  });
  await page.goto('/antares-materials.html');
  await expect(page.locator('#transport-record')).toBeVisible();
  await page.locator('#transport-select').selectOption('l24');
  await expect(page.locator('#transport-status')).toContainText('No transport result is shown.');
  await expect(page.locator('#transport-record')).toBeHidden();
  await expect(page.locator('#transport-select')).toBeEnabled();
  await selectTransportRecord(page, 'l12extended', 'antares-sic-transport-l12-480ps.json');
  await expect(page.locator('#transport-record')).toBeVisible();
  await expect(page.locator('#transport-diagnostic')).toContainText('4.151 W/(m K)');
});

test('transport reservoir bands use the recorded physical width', async ({ page }) => {
  const response = await page.request.get('/data/antares-sic-transport.json');
  const fixture = await response.json();
  fixture.run = 'synthetic narrow-reservoir rendering fixture';
  fixture.parameters.reservoir_width_A = 2;
  const expectedWidth = (410 * 2) / fixture.parameters.box_lengths_A[2];
  await page.route('**/data/antares-sic-transport.json', (route) =>
    route.fulfill({ json: fixture }),
  );
  await page.goto('/antares-materials.html');
  await expect(page.locator('#transport-record')).toBeVisible();
  for (const slab of ['.hot-slab', '.cold-slab']) {
    expect(
      Number(await page.locator(`#transport-profile ${slab}`).getAttribute('width')),
    ).toBeCloseTo(expectedWidth, 10);
  }
});

test('prepared numerical records switch together with snapshots, plots, and downloads', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await expect(page.locator('#open-atoms')).toBeEnabled();
  await page.locator('#open-atoms').click();
  for (const [record, step, file] of [
    ['prepared075', '0.075', '0075'],
    ['prepared0375', '0.0375', '00375'],
  ]) {
    await page.locator(`[data-atomic-record="${record}"]`).click();
    await expect(page.locator('#atomic-status')).toContainText(`864 atoms · ${step} fs`);
    await expect(page.locator('#atomic-status')).toContainText('Stability screen passed.');
    await expect(page.locator(`[data-atomic-record="${record}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('#atomic-download')).toHaveAttribute(
      'href',
      `/data/antares-sic-prepared-${file}.json`,
    );
    await expect(page.locator('#atomic-position')).toHaveValue('0');
    await expect(page.locator('#atomic-context')).toContainText('identical initial atoms');
    await page.locator('#atomic-position').fill('100');
    await page.locator('#atomic-position').dispatchEvent('input');
    await expect(page.locator('#atomic-time')).toContainText('30 ps / 30 ps');
  }
  await page.locator('#open-atoms').click();
  await page
    .locator('.visual')
    .screenshot({ path: `output/antares/prepared-atoms-${test.info().project.name}.png` });
  await page.locator('[data-atomic-record="original"]').click();
  await expect(page.locator('#atomic-status')).toContainText('512 atoms');
  await expect(page.locator('#atomic-status')).toContainText('Stability screen failed.');
  await expect(page.locator('#atomic-context')).toContainText('density, box shape');
  await expect(page.locator('#atomic-play')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('static vacancy lesson shows actual configurations and keeps transport claims separate', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/antares-materials.html');
  await page.locator('#material-vacancy-appendix>summary').click();
  await expect(page.locator('#vacancy-status')).toContainText('1000 atoms');
  await expect(page.locator('#vacancy-checks')).toContainText('8 of 8');
  await page.locator('#vacancy-state').selectOption('initial');
  await expect(page.locator('#vacancy-status')).toContainText('999 atoms · initial vacancy');
  await page.locator('#vacancy-state').selectOption('relaxed');
  await expect(page.locator('#vacancy-status')).toContainText('relaxed vacancy');
  await expect(page.locator('#vacancy-energy')).toContainText('1.904640 eV');
  await page.locator('#vacancy-species').selectOption('1');
  await expect(page.locator('#vacancy-energy')).toContainText('4.555047 eV');
  await page.locator('#vacancy-lesson summary').click();
  await expect(page.locator('#vacancy-terms')).toContainText('= 4.555047 eV');
  await expect(page.locator('#vacancy-reference')).toContainText(
    'μ(removed Si) = [μ(SiC) + μ(Si, bulk) − μ(C, bulk)] / 2',
  );
  await page.locator('#vacancy-species').selectOption('0');
  await expect(page.locator('#vacancy-terms')).toContainText('= 1.904640 eV');
  await expect(page.locator('#vacancy-reference')).toContainText(
    'μ(removed C) = [μ(SiC) − μ(Si, bulk) + μ(C, bulk)] / 2',
  );
  await page.locator('#vacancy-lesson details').screenshot({
    path: `output/antares/vacancy-energy-terms-${test.info().project.name}.png`,
    scale: 'css',
  });
  await page.locator('#vacancy-lesson summary').click();
  await expect(page.locator('#vacancy-status')).toContainText('No time trajectory');
  await page.locator('#vacancy-cutaway').uncheck();
  await page.locator('#vacancy-cutaway').check();
  await page.locator('#vacancy-canvas').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('+');
  await page.locator('#vacancy-home').click();
  await page.locator('#vacancy-lesson').screenshot({
    path: `output/antares/static-vacancy-${test.info().project.name}.png`,
    scale: 'css',
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('missing static vacancy data leaves the result unavailable', async ({ page }) => {
  await page.route('**/data/antares-sic-vacancies.json', (route) =>
    route.fulfill({ status: 404, body: 'missing' }),
  );
  await page.goto('/antares-materials.html');
  await page.locator('#material-vacancy-appendix>summary').click();
  await expect(page.locator('#vacancy-status')).toContainText('No vacancy result is shown');
  await expect(page.locator('#vacancy-species')).toBeDisabled();
  await expect(page.locator('#vacancy-state')).toBeDisabled();
  await expect(page.locator('#vacancy-energy')).toBeEmpty();
  await expect(page.locator('#graphics-status')).toHaveText('Drag to orbit · select a component');
});

test('transport length and bath-width controls retain failed physical screens', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(page, 'l24fixed', 'antares-sic-transport-l24-fixed-width.json');
  await expect(page.locator('#transport-parameters')).toContainText('1728 atoms');
  await expect(page.locator('#transport-parameters')).toContainText(
    '4.424 Å initial reservoir width',
  );
  await expect(page.locator('#transport-parameters')).toContainText('0.1 ps reservoir damping');
  await expect(page.locator('#transport-verdict')).toContainText('1 declared screen failed');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Agreement between the two heat paths',
  ]);
  await expect(page.locator('#transport-diagnostic')).toContainText('3.499 W/(m K)');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l24-fixed-width.json',
  );
  await page.locator('#transport-average').uncheck();
  await page.locator('#transport-window').fill('39');
  await page.locator('#transport-window').dispatchEvent('input');
  await expect(page.locator('#transport-time')).toHaveText('29.25–30 ps measurement window');
  await selectTransportRecord(page, 'l48', 'antares-sic-transport-l48.json');
  await expect(page.locator('#transport-parameters')).toContainText('3456 atoms');
  await expect(page.locator('#transport-verdict')).toContainText('2 declared screens failed');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Reservoir power balance',
    'Block sampling',
  ]);
  await expect(page.locator('#transport-balance')).toContainText('12.32%');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–30 ps');
  await expect(page.locator('#transport-window')).toHaveValue('0');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l48.json',
  );
  await page.locator('.transport-lesson').screenshot({
    path: `output/antares/transport-controls-${test.info().project.name}.png`,
    scale: 'css',
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('transport second-seed repeat retains failures and reveals shared bath initialization', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(page, 'l12long', 'antares-sic-transport-l12-long.json');
  await expect(page.locator('#transport-seeds')).toHaveText(
    'Executed random seeds: initial velocity 829173; hot bath 829174; cold bath 829175.',
  );
  await page.locator('#transport-average').uncheck();
  await page.locator('#transport-window').fill('159');
  await page.locator('#transport-window').dispatchEvent('input');
  await selectTransportRecord(page, 'l12repeat', 'antares-sic-transport-l12-seed829174.json');
  await expect(page.locator('#transport-seeds')).toHaveText(
    'Executed random seeds: initial velocity 829174; hot bath 829175; cold bath 829176.',
  );
  await expect(page.locator('#transport-verdict')).toContainText('4 declared screens failed');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Agreement between the two heat paths',
    'Linear temperature profiles',
    'Block sampling',
    'Agreement between measurement halves',
  ]);
  await expect(page.locator('#transport-halves')).toContainText('61.4%');
  await expect(page.locator('#transport-sampling')).toContainText('81.7 W/(m K)');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–120 ps');
  await expect(page.locator('#transport-window')).toHaveValue('0');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-seed829174.json',
  );
  await expect(page.locator('.transport-lesson')).toContainText(
    'Statistical independence of bath driving is unverified.',
  );
  await page.locator('.transport-lesson').screenshot({
    path: `output/antares/transport-seed-repeat-${test.info().project.name}.png`,
    scale: 'css',
  });
  await selectTransportRecord(page, 'l12long', 'antares-sic-transport-l12-long.json');
  await expect(page.locator('#transport-verdict')).toContainText('1 declared screen failed');
  await expect(page.locator('#transport-halves')).toContainText('31.4%');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('transport damping control preserves failed sampling and paired comparison limits', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(page, 'l12damping', 'antares-sic-transport-l12-damping02.json');
  await expect(page.locator('#transport-parameters')).toContainText('0.2 ps reservoir damping');
  await expect(page.locator('#transport-verdict')).toContainText('2 declared screens failed');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Block sampling',
    'Agreement between measurement halves',
  ]);
  await expect(page.locator('#transport-halves')).toContainText('26.79%');
  await expect(page.locator('#transport-sampling')).toContainText('72.96%');
  await expect(page.locator('#transport-diagnostic')).toContainText('5.311 W/(m K)');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–120 ps');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-damping02.json',
  );
  await expect(page.locator('.transport-lesson')).toContainText(
    'this comparison does not select a preferred damping time.',
  );
  await page.locator('.transport-lesson').screenshot({
    path: `output/antares/transport-damping-${test.info().project.name}.png`,
    scale: 'css',
  });
  await selectTransportRecord(page, 'l12long', 'antares-sic-transport-l12-long.json');
  await expect(page.locator('#transport-parameters')).toContainText('0.1 ps reservoir damping');
  await expect(page.locator('#transport-verdict')).toContainText('1 declared screen failed');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('transport disjoint-seed repeat retains failures despite stable halves', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(page, 'l12disjoint', 'antares-sic-transport-l12-seed929173.json');
  await expect(page.locator('#transport-seeds')).toHaveText(
    'Executed random seeds: initial velocity 929173; hot bath 929174; cold bath 929175.',
  );
  await expect(page.locator('#transport-verdict')).toContainText('3 declared screens failed');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Agreement between the two heat paths',
    'Linear temperature profiles',
    'Block sampling',
  ]);
  await expect(page.locator('#transport-halves')).toContainText('8.05%');
  await expect(page.locator('#transport-sampling')).toContainText('22.45%');
  await expect(page.locator('#transport-diagnostic')).toContainText('5.362 W/(m K)');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-seed929173.json',
  );
  await expect(page.locator('.transport-lesson')).toContainText(
    'distinct seeds do not establish convergence.',
  );
  await page.locator('.transport-lesson').screenshot({
    path: `output/antares/transport-disjoint-seed-${test.info().project.name}.png`,
    scale: 'css',
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('transport fixed-width L48 retains sampling failures and the physical reservoir bands', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(page, 'l48fixed', 'antares-sic-transport-l48-fixed-width.json');
  await expect(page.locator('#transport-parameters')).toContainText('3456 atoms');
  await expect(page.locator('#transport-parameters')).toContainText(
    '4.424 Å initial reservoir width',
  );
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Block sampling',
    'Agreement between measurement halves',
  ]);
  await expect(page.locator('#transport-halves')).toContainText('21.28%');
  await expect(page.locator('#transport-sampling')).toContainText('25.51%');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l48-fixed-width.json',
  );
  const width = Number(await page.locator('#transport-profile .hot-slab').getAttribute('width'));
  expect(width).toBeGreaterThan(8);
  expect(width).toBeLessThan(10);
  await selectTransportRecord(page, 'l48', 'antares-sic-transport-l48.json');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Reservoir power balance',
    'Block sampling',
  ]);
  expect(
    Number(await page.locator('#transport-profile .hot-slab').getAttribute('width')),
  ).toBeGreaterThan(width * 3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('transport temperature-difference control separates targets from measured response', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(page, 'l12gradient', 'antares-sic-transport-l12-delta100.json');
  await expect(page.locator('#transport-parameters')).toContainText(
    'reservoirs at 1550 and 1450 K',
  );
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Agreement between the two heat paths',
    'Linear temperature profiles',
    'Block sampling',
    'Agreement between measurement halves',
  ]);
  await expect(page.locator('#transport-halves')).toContainText('73.79%');
  await expect(page.locator('#transport-conductance')).toContainText('Difference: 67.1 K');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-delta100.json',
  );
  await expect(page.locator('.transport-lesson')).toContainText(
    'these comparisons do not establish linear response.',
  );
  await selectTransportRecord(page, 'l12long', 'antares-sic-transport-l12-long.json');
  await expect(page.locator('#transport-parameters')).toContainText(
    'reservoirs at 1600 and 1400 K',
  );
  await expect(page.locator('#transport-verdict')).toContainText('1 declared screen failed');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('transport wider transverse cell passes local screens while retaining material limits', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(page, 't4l12', 'antares-sic-transport-t4-l12.json');
  await expect(page.locator('#transport-parameters')).toContainText('1536 atoms');
  await expect(page.locator('#transport-status')).toHaveText(
    'Completed pilot · local screens passed; bulk conductivity remains unverified',
  );
  await expect(page.locator('#transport-failures li')).toHaveCount(0);
  await expect(page.locator('#transport-verdict')).toContainText(
    'Size, gradient, sampling, and independent material checks are still required.',
  );
  await expect(page.locator('#transport-diagnostic')).toContainText('3.937 W/(m K)');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-t4-l12.json',
  );
  await expect(page.locator('.transport-lesson')).toContainText(
    'Two records at one width do not establish transverse convergence or bulk conductivity.',
  );
  await selectTransportRecord(page, 't4repeat', 'antares-sic-transport-t4-l12-seed929173.json');
  await expect(page.locator('#transport-status')).toHaveText(
    'Completed pilot · local screens passed; bulk conductivity remains unverified',
  );
  await expect(page.locator('#transport-failures li')).toHaveCount(0);
  await expect(page.locator('#transport-diagnostic')).toContainText('4.267 W/(m K)');
  await expect(page.locator('#transport-seeds')).toContainText('929173');
  await expect(page.locator('#transport-seeds')).toContainText('929174');
  await expect(page.locator('#transport-seeds')).toContainText('929175');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-t4-l12-seed929173.json',
  );
  await selectTransportRecord(page, 't5l12', 'antares-sic-transport-t5-l12.json');
  await expect(page.locator('#transport-parameters')).toContainText('2400 atoms');
  await expect(page.locator('#transport-failures li')).toHaveCount(0);
  await expect(page.locator('#transport-diagnostic')).toContainText('3.856 W/(m K)');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-t5-l12.json',
  );
  await expect(page.locator('.transport-lesson')).toContainText(
    'means differ by 2.09% of their symmetric mean',
  );
  await expect(page.locator('.transport-lesson')).toContainText(
    'This finite-cell width check does not establish statistical equivalence or bulk conductivity.',
  );
  await selectTransportRecord(page, 'l12', 'antares-sic-transport.json');
  await expect(page.locator('#transport-failures li')).toHaveCount(4);
  await expect(page.locator('#transport-status')).toContainText('transport screens failed');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('transport extension exposes all 480 ps and preserves the failed shorter record', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(page, 'l12extended', 'antares-sic-transport-l12-480ps.json');
  await expect(page.locator('#transport-status')).toHaveText(
    'Completed pilot · local screens passed; bulk conductivity remains unverified',
  );
  await expect(page.locator('#transport-diagnostic')).toContainText('4.151 W/(m K)');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–480 ps');
  await expect(page.locator('#transport-window')).toHaveAttribute('max', '639');
  await expect(page.locator('#transport-halves')).toContainText(
    'First 240 ps: 4.344 W/(m K). Second half: 4.189 W/(m K).',
  );
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-480ps.json',
  );
  await expect(page.locator('.transport-lesson')).toContainText(
    'These are nested measurements, not independent repeats.',
  );
  await page.locator('#transport-average').uncheck();
  await page.locator('#transport-window').fill('639');
  await page.locator('#transport-window').dispatchEvent('input');
  await expect(page.locator('#transport-time')).toHaveText('479.25–480 ps measurement window');
  await selectTransportRecord(page, 'l12long', 'antares-sic-transport-l12-long.json');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Agreement between measurement halves',
  ]);
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–120 ps');
  await page.locator('#material-evidence summary').click();
  await expect(page.locator('#material-evidence table')).toBeVisible();
  await expect(page.locator('#material-evidence tbody tr')).toHaveCount(3);
  await expect(page.locator('#material-evidence tbody td').first()).toHaveCSS(
    'white-space',
    'nowrap',
  );
  await expect(page.locator('#material-evidence')).toContainText(
    'They are not interchangeable validation targets.',
  );
  await expect(page.locator('#material-evidence')).toContainText(
    'It is not a confidence interval.',
  );
  const reference = await page.request.get('/data/antares-sic-goela-reference.json');
  expect(reference.ok()).toBe(true);
  const reading = await reference.json();
  expect(reading.temperature_K).toBe(1500);
  expect(reading.temperature_C).toBe(1226.85);
  expect(reading.interpolated_conductivity_W_per_mK).toBeCloseTo(63.717325227963535, 8);
  expect(reading.source.source_sha256).toBe(
    '039dd8b4e539bef8035ede8be88cfa46057ef49da54c4075c75458fb60624f1b',
  );
  await page.locator('#material-evidence').screenshot({
    path: `output/antares/material-evidence-${test.info().project.name}.png`,
    scale: 'css',
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('complete bath controls show failed checks and retain full measurement plots', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  for (const [key, failures, value, file] of [
    ['l12damping480', ['Agreement between measurement halves'], '4.312', 'damping02'],
    [
      'l12gradient480',
      ['Block sampling', 'Agreement between measurement halves'],
      '3.874',
      'delta100',
    ],
  ] as const) {
    await selectTransportRecord(page, key, `antares-sic-transport-l12-${file}-480ps.json`);
    await expect(page.locator('#transport-time')).toHaveText('Full average · 0–480 ps');
    await expect(page.locator('#transport-failures li')).toHaveText([...failures]);
    await expect(page.locator('#transport-diagnostic')).toContainText(`${value} W/(m K)`);
    await expect(page.locator('#transport-download')).toHaveAttribute(
      'href',
      `/data/antares-sic-transport-l12-${file}-480ps.json`,
    );
    await page.locator('#transport-average').uncheck();
    await page.locator('#transport-window').fill('639');
    await expect(page.locator('#transport-time')).toContainText('480 ps');
  }
  await expect(page.locator('.transport-lesson')).toContainText(
    'The declared bath sensitivity screen fails',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('complete L24 record exposes all windows and preserves the failed shorter record', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  await selectTransportRecord(
    page,
    'l24extended',
    'antares-sic-transport-l24-fixed-width-480ps.json',
  );
  await expect(page.locator('#transport-parameters')).toContainText('1728 atoms');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–480 ps');
  await expect(page.locator('#transport-verdict')).toContainText('The local screens passed.');
  await expect(page.locator('#transport-diagnostic')).toContainText('5.226 W/(m K)');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l24-fixed-width-480ps.json',
  );
  await page.locator('#transport-average').uncheck();
  await page.locator('#transport-window').fill('639');
  await expect(page.locator('#transport-time')).toContainText('480 ps');
  await expect(page.locator('.transport-lesson')).toContainText(
    'This finite-cell model check passes.',
  );
  await selectTransportRecord(page, 'l24fixed', 'antares-sic-transport-l24-fixed-width.json');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–30 ps');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Agreement between the two heat paths',
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('complete L48 record exposes all windows and preserves failed shorter screens', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  await selectTransportRecord(
    page,
    'l48extended',
    'antares-sic-transport-l48-fixed-width-480ps.json',
  );
  await expect(page.locator('#transport-parameters')).toContainText('3456 atoms');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–480 ps');
  await expect(page.locator('#transport-verdict')).toContainText('The local screens passed.');
  await expect(page.locator('#transport-diagnostic')).toContainText('6.505 W/(m K)');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l48-fixed-width-480ps.json',
  );
  await page.locator('#transport-average').uncheck();
  await page.locator('#transport-window').fill('639');
  await expect(page.locator('#transport-time')).toContainText('480 ps');
  await expect(page.locator('.transport-lesson')).toContainText('The prediction error is 7.70%');
  await expect(page.locator('.transport-lesson')).toContainText(
    'The 480 ps bath sensitivity screen below fails; the completed 1920 ps screen passes.',
  );
  await selectTransportRecord(page, 'l48fixed', 'antares-sic-transport-l48-fixed-width.json');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–30 ps');
  await expect(page.locator('#transport-failures')).toContainText('sampling');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('recorded transport atoms retain reference identity through playback and stability switching', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await expect(page.locator('[data-atomic-record=transport]')).toBeEnabled();
  await selectTransportRecord(
    page,
    'l48extended',
    'antares-sic-transport-l48-fixed-width-480ps.json',
  );
  await page.locator('#transport-reference-atoms').click();
  await expect(page.locator('#atomic-status')).toContainText('864 atoms');
  await expect(page.locator('#atomic-status')).toContainText('480 ps reservoir-driven reference');
  await expect(page.locator('#atomic-status')).not.toContainText('Stability screen');
  await expect(page.locator('#atomic-context')).toContainText('12-cell reference');
  await expect(page.locator('#atomic-context')).toContainText('not temperature');
  await expect(page.locator('#atomic-position')).toHaveAttribute('max', '160');
  await page.locator('#atomic-position').fill('160');
  await expect(page.locator('#atomic-time')).toContainText('480 ps / 480 ps');
  await expect(page.locator('#atomic-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-480ps-atoms.json',
  );
  await expect(page.locator('#atomic-notice')).toContainText(
    'do not resolve atomic vibrations or phonon propagation',
  );
  await page.locator('#atomic-play').click();
  await expect(page.locator('#atomic-play')).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(async () => Number(await page.locator('#atomic-position').inputValue()))
    .toBeGreaterThan(0);
  await page.locator('#atomic-play').click();
  await page.locator('.visual').screenshot({
    path: `output/antares/transport-atoms-${test.info().project.name}.png`,
    scale: 'css',
  });
  await page.locator('[data-atomic-record=prepared075]').click();
  await expect(page.locator('#atomic-status')).toContainText('Stability screen passed');
  await expect(page.locator('#atomic-position')).toHaveAttribute('max', '100');
  await expect(page.locator('#atomic-notice')).toContainText(
    'does not calculate thermal conductivity',
  );
  await expect(page.locator('#transport-select')).toHaveValue('l48extended');
  expect(errors).toEqual([]);
});

test('an invalid transport atom record cannot receive the reference labels', async ({ page }) => {
  await page.route('**/data/antares-sic-transport-l12-480ps-atoms.json', (route) =>
    route.fulfill({ json: { kind: 'sic-stability-pilot-v1' } }),
  );
  await page.goto('/antares-materials.html');
  await expect(page.locator('#atomic-status')).toContainText('Stability screen failed');
  await page.locator('#open-atoms').click();
  await page.locator('[data-atomic-record=transport]').click();
  await expect(page.locator('#atomic-status')).toContainText(
    'The previous record remains displayed',
  );
  await expect(page.locator('[data-atomic-record=original]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('[data-atomic-record=transport]')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.locator('#atomic-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-pilot.json',
  );
  await expect(page.locator('#atomic-position')).toHaveAttribute('max', '100');
  await expect(page.locator('#atomic-context')).toContainText('Original pilot');
});

test('material evidence distinguishes source sampling and transport methods', async ({ page }) => {
  await page.goto('/antares-materials.html');
  const evidence = page.locator('#material-evidence');
  await evidence.locator('summary').click();
  await expect(evidence).toContainText('at least 9.6 ns per calculation');
  await expect(evidence).toContainText('at least 20 independent calculations');
  await expect(evidence).toContainText('without imposed hot and cold reservoirs');
  await expect(evidence).toContainText('does not replace independent calculations');
  await expect(evidence.locator('table')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('transport context opens on request while measurement controls remain available', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  const context = page.locator('#transport-context');
  await expect(context).not.toHaveAttribute('open');
  await expect(page.locator('#transport-average')).toBeVisible();
  await expect(page.locator('#transport-profile')).toBeVisible();
  await expect(context.locator('p').first()).not.toBeVisible();
  await context.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(context).toHaveAttribute('open', '');
  await expect(context.locator('p').first()).toBeVisible();
  await expect(context).toContainText('The declared bath sensitivity screen fails');
  await context.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(context).not.toHaveAttribute('open');
  await selectTransportRecord(
    page,
    'l48extended',
    'antares-sic-transport-l48-fixed-width-480ps.json',
  );
  await expect(page.locator('#transport-time')).toContainText('480 ps');
  await expect(page.locator('#transport-diagnostic')).toContainText('6.505 W/(m K)');
  const labelBounds = await page
    .locator('#transport-profile text, #transport-energy text')
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const bounds = node.getBoundingClientRect();
        const plot = node.closest('svg')!.getBoundingClientRect();
        return {
          height: bounds.height,
          left: bounds.left - plot.left,
          right: bounds.right - plot.left,
          width: plot.width,
        };
      }),
    );
  for (const bounds of labelBounds) {
    expect(bounds.height).toBeGreaterThanOrEqual(11);
    expect(bounds.left).toBeGreaterThanOrEqual(4);
    expect(bounds.right).toBeLessThanOrEqual(bounds.width);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('fit-region exploration changes the plotted bins without changing declared checks', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  await selectTransportRecord(
    page,
    'l24extended',
    'antares-sic-transport-l24-fixed-width-480ps.json',
  );
  await page.getByText('Does the fitted region change the estimate?', { exact: true }).click();
  await expect(page.locator('#transport-fit-result')).toContainText('5.226 W/(m K)');
  await expect(page.locator('#transport-fit-profile circle')).toHaveCount(16);
  const checks = await page.locator('#transport-checks').textContent();
  await page.locator('#transport-fit-region').selectOption('2');
  await expect(page.locator('#transport-fit-result')).toContainText('4.579 W/(m K)');
  await expect(page.locator('#transport-fit-result')).toContainText('-12.37%');
  await expect(page.locator('#transport-fit-profile circle')).toHaveCount(8);
  await expect(page.locator('#transport-checks')).toHaveText(checks!);
  await expect(page.locator('#transport-diagnostic')).toContainText('5.226 W/(m K)');
  await selectTransportRecord(
    page,
    'l48extended',
    'antares-sic-transport-l48-fixed-width-480ps.json',
  );
  await expect(page.locator('#transport-fit-region')).toHaveValue('0');
  await expect(page.locator('#transport-fit-result')).toContainText('6.505 W/(m K)');
  await page.locator('#transport-fit-region').selectOption('1');
  await expect(page.locator('#transport-fit-result')).toContainText('6.719 W/(m K)');
  await expect(page.locator('#transport-fit-profile circle')).toHaveCount(12);
  await selectTransportRecord(page, 'l12', 'antares-sic-transport.json');
  await expect(page.locator('#transport-failures')).toContainText('Block sampling');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('completed disjoint-seed repeat exposes 480 ps and preserves its failed prefix', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await selectTransportRecord(
    page,
    'l12disjoint480',
    'antares-sic-transport-l12-480ps-seed929173.json',
  );
  await expect(page.locator('#transport-status')).toHaveText(
    'Completed pilot · local screens passed; bulk conductivity remains unverified',
  );
  await expect(page.locator('#transport-seeds')).toHaveText(
    'Executed random seeds: initial velocity 929173; hot bath 929174; cold bath 929175.',
  );
  await expect(page.locator('#transport-diagnostic')).toContainText('4.181 W/(m K)');
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–480 ps');
  await expect(page.locator('#transport-window')).toHaveAttribute('max', '639');
  await expect(page.locator('#transport-halves')).toContainText(
    'First 240 ps: 3.884 W/(m K). Second half: 4.548 W/(m K).',
  );
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-480ps-seed929173.json',
  );
  await page.locator('#transport-average').uncheck();
  await page.locator('#transport-window').fill('639');
  await page.locator('#transport-window').dispatchEvent('input');
  await expect(page.locator('#transport-time')).toHaveText('479.25–480 ps measurement window');
  await page.locator('#transport-context summary').click();
  await expect(page.locator('#transport-context')).toContainText(
    'Their symmetric relative difference is 0.709%.',
  );
  await expect(page.locator('#transport-context')).toContainText(
    'No seed-agreement threshold was declared.',
  );
  await expect(page.locator('#transport-context')).toContainText(
    'The 480 ps bath sensitivity screen fails; the completed 1920 ps screen below passes.',
  );
  await selectTransportRecord(page, 'l12disjoint', 'antares-sic-transport-l12-seed929173.json');
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Agreement between the two heat paths',
    'Linear temperature profiles',
    'Block sampling',
  ]);
  await expect(page.locator('#transport-time')).toHaveText('Full average · 0–120 ps');
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-seed929173.json',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('completed 1920 ps bath study exposes endpoints and preserves failed shorter controls', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  for (const [key, value, file] of [
    ['l12final', '4.227', ''],
    ['l12damping1920', '4.192', '-damping02'],
    ['l12gradient1920', '4.398', '-delta100'],
  ] as const) {
    await selectTransportRecord(page, key, `antares-sic-transport-l12${file}-1920ps.json`);
    await expect(page.locator('#transport-time')).toHaveText('Full average · 0–1,920 ps');
    await expect(page.locator('#transport-verdict')).toContainText('The local screens passed.');
    await expect(page.locator('#transport-failures li')).toHaveCount(0);
    await expect(page.locator('#transport-diagnostic')).toContainText(`${value} W/(m K)`);
    await expect(page.locator('#transport-download')).toHaveAttribute(
      'href',
      `/data/antares-sic-transport-l12${file}-1920ps.json`,
    );
    await page.locator('#transport-average').uncheck();
    await page.locator('#transport-window').fill('2559');
    await expect(page.locator('#transport-time')).toContainText('1,920 ps');
  }
  await expect(page.locator('#transport-bath-final')).toContainText(
    'The declared 1920 ps bath sensitivity screen passes.',
  );
  await selectTransportRecord(
    page,
    'l12gradient480',
    'antares-sic-transport-l12-delta100-480ps.json',
  );
  await expect(page.locator('#transport-failures li')).toHaveText([
    'Block sampling',
    'Agreement between measurement halves',
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('completed carbon vacancy transport and atoms retain their own identity', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-materials.html');
  await expect(page.locator('#transport-select')).toBeEnabled();
  await selectTransportRecord(
    page,
    'l12vacancy1920',
    'antares-sic-transport-l12-carbon-vacancy-1920ps.json',
  );
  await expect(page.locator('#transport-parameters')).toContainText('863 atoms');
  await expect(page.locator('#transport-time')).toContainText('1,920 ps');
  await expect(page.locator('#transport-diagnostic')).toContainText('4.386 W/(m K)');
  await expect(page.locator('#transport-material-scope')).toContainText('one carbon vacancy');
  await expect(page.locator('#transport-material-scope')).not.toContainText('no vacancies');
  await expect(page.locator('#transport-verdict')).toContainText('local screens passed');
  await page.locator('#open-atoms').click();
  await page.locator('[data-atomic-record=vacancy]').click();
  await expect(page.locator('#atomic-status')).toContainText('863 atoms');
  await expect(page.locator('#atomic-status')).toContainText(
    '1,920 ps reservoir-driven carbon-vacancy record',
  );
  await expect(page.locator('#atomic-context')).toContainText(
    '432 silicon atoms and 431 carbon atoms',
  );
  await expect(page.locator('#atomic-notice')).toContainText('12 ps apart');
  await expect(page.locator('#atomic-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-carbon-vacancy-1920ps-atoms.json',
  );
  await page.locator('#atomic-position').fill('160');
  await page.locator('#atomic-position').dispatchEvent('input');
  await expect(page.locator('#atomic-time')).toContainText('snapshot 161 of 161');
  await page
    .locator('.visual')
    .screenshot({ path: `output/antares/vacancy-transport-${test.info().project.name}.png` });
  await page.locator('[data-atomic-record=transport]').click();
  await expect(page.locator('#atomic-status')).toContainText('864 atoms');
  await expect(page.locator('#atomic-context')).toContainText('Complete 480 ps reference');
  await selectTransportRecord(page, 'l12final', 'antares-sic-transport-l12-1920ps.json');
  await expect(page.locator('#transport-material-scope')).toContainText('no vacancies');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('vacancy comparison links raw evidence and both complete calculations', async ({
  page,
  request,
}) => {
  const response = await request.get('/data/antares-sic-vacancy-transport-comparison-1920ps.json');
  expect(response.ok()).toBe(true);
  const report = await response.json();
  expect(report.records.map((record: { atoms: number }) => record.atoms)).toEqual([864, 863]);
  expect(
    report.records.every(
      (record: { failed_local_checks: string[] }) => record.failed_local_checks.length === 0,
    ),
  ).toBe(true);
  expect(report.relative_change).toBeCloseTo(0.037651669870346405, 12);
  await page.goto('/antares-materials.html');
  const comparison = page.locator('#transport-vacancy-comparison');
  await comparison.locator('summary').click();
  await expect(comparison).toContainText('3.765% above');
  await expect(comparison).toContainText('does not establish that vacancies increase conductivity');
  await expect(comparison).toContainText('not an irradiation dose');
  await page.locator('#transport-compare-vacancy').click();
  await expect(page.locator('#transport-parameters')).toContainText('863 atoms');
  await expect(page.locator('#transport-select')).toBeEnabled();
  await page.locator('#transport-compare-perfect').click();
  await expect(page.locator('#transport-parameters')).toContainText('864 atoms');
  await expect(page.locator('#transport-diagnostic')).toContainText('4.227 W/(m K)');
  await page.locator('#transport-vacancy-atoms').click();
  await expect(page.locator('#atomic-status')).toContainText('863 atoms');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('component inspection preserves the learner camera and reset remains explicit', async ({
  page,
}) => {
  await page.goto('/antares-reactor.html');
  await expect(page.locator('#graphics-status')).toContainText('Drag to orbit');
  const leaders = page.locator('#label-leaders');
  await expect(leaders.locator('path').first()).toBeAttached();
  const initial = await leaders.innerHTML();
  await page.locator('#antares-scene').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
  await expect.poll(() => leaders.innerHTML()).not.toBe(initial);
  // Wait for unchanged anchors across real frames before the equality assertion.
  const settle = () =>
    leaders.evaluate(
      (element) =>
        new Promise<void>((resolve, reject) => {
          let previous = element.innerHTML,
            quietFrames = 0,
            quietSince = performance.now();
          const timeout = setTimeout(() => {
            cancelAnimationFrame(frame);
            reject(new Error('Component anchors did not stop changing across animation frames'));
          }, 15000);
          let frame = requestAnimationFrame(function sample(now) {
            const current = element.innerHTML;
            if (current !== previous) {
              previous = current;
              quietFrames = 0;
              quietSince = now;
            } else quietFrames++;
            if (quietFrames >= 6 && now - quietSince >= 600) {
              clearTimeout(timeout);
              resolve();
              return;
            }
            frame = requestAnimationFrame(sample);
          });
        }),
    );
  await settle();
  const inspected = await leaders.innerHTML();
  await openAntaresComponent(page, 'core');
  await settle();
  expect(await leaders.innerHTML()).toBe(inspected);
  await page.getByRole('button', { name: 'Reset view', exact: true }).click();
  await expect.poll(() => leaders.innerHTML()).not.toBe(inspected);
});

test('thermal decision links material margin to an ideal work bound', async ({ page }) => {
  await page.goto('/antares-materials.html');
  await expect(page.locator('#thermal-result')).toContainText('Margin: 200.0 K');
  await page.locator('#thermal-predict').selectOption('cooler');
  await expect(page.locator('#thermal-feedback')).toContainText('margin falls');
  await page.locator('#thermal-hot').fill('1100');
  await page.locator('#thermal-hot').dispatchEvent('input');
  await expect(page.locator('#thermal-result')).toContainText('illustrative limit exceeded');
  await expect(page.locator('#thermal-fuel-svg')).toHaveText('1200.0 K');
  await page.locator('#thermal-hot').fill('900');
  await page.locator('#thermal-hot').dispatchEvent('input');
  await page.locator('#thermal-k').fill('100');
  await page.locator('#thermal-k').dispatchEvent('input');
  await expect(page.locator('#thermal-result')).toContainText('Margin: 150.0 K');
  await expect(page.locator('#thermal-work-svg')).toHaveText('Work ≤ 33.33 kW');
  await page.locator('#thermal-transfer').selectOption('drop');
  await expect(page.locator('#thermal-transfer-feedback')).toContainText('Correct');
  await page
    .locator('#thermal-tradeoff')
    .screenshot({ path: `output/antares/thermal-${test.info().project.name}.png`, scale: 'css' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

import { test, expect } from '@playwright/test';

test('thermal tutorial exposes wall prediction and readable boundary equations', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-03.html');
  const heading = page.getByRole('heading', { name: 'Which atoms reach the wall?' });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  for (const label of [
    'Incident particle flux from a local Maxwellian',
    'Laboratory energy flux and wall mechanical power per area',
    'Wall heat is thermal exchange plus tangential slip dissipation',
  ]) {
    const equation = page.locator(`math[aria-label="${label}"]`);
    await equation.scrollIntoViewIfNeeded();
    await expect(equation).toBeVisible();
    expect(
      await equation.evaluate((element) => element.getBoundingClientRect().width),
    ).toBeGreaterThan(20);
  }
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the wall-energy prediction', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open', '');
  await answer.locator('summary').click();
  await expect(answer.getByRole('cell', { name: '0.14530 W/m²', exact: true })).toBeVisible();
  await expect(answer).toContainText('not measured lithium wall properties');
  await expect(page.getByText('local wall moment reference')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'local wall moment reference' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await answer.scrollIntoViewIfNeeded();
  await info.attach('wall-energy-prediction', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  expect(errors).toEqual([]);
});

test('thermal tutorial explains rarefaction and collisionless wall loss', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-03.html');
  const heading = page.getByRole('heading', {
    name: 'When does the wall-flux model stop applying?',
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  const rarefaction = page
    .locator('details')
    .filter({ has: page.getByText('Check the rarefaction prediction', { exact: true }) });
  await expect(rarefaction).not.toHaveAttribute('open', '');
  await rarefaction.locator('summary').click();
  await expect(rarefaction).toContainText('increases by a factor of 100');
  const equation = page.locator(
    'math[aria-label="Collisionless time and fixed Maxwellian comparison"]',
  );
  await equation.scrollIntoViewIfNeeded();
  await expect(equation).toBeVisible();
  expect(
    await equation.evaluate((element) => element.getBoundingClientRect().width),
  ).toBeGreaterThan(20);
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the collisionless prediction', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open', '');
  await answer.locator('summary').click();
  await expect(answer.getByRole('cell', { name: '8.4339%', exact: true })).toBeVisible();
  await expect(answer.getByRole('cell', { name: '15.9592%', exact: true })).toBeVisible();
  expect(
    await answer.locator('table').evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
  await expect(page.getByText('collisionless reference')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'collisionless reference' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await answer.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `output/graduate-rarefied-wall-lesson-20261130/${info.project.name}.png`,
  });
  expect(errors).toEqual([]);
});

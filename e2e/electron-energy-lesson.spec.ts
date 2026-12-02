import { test, expect } from '@playwright/test';

test('electron-energy contents link opens the prediction and worked answer', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-03.html');
  await page.locator('.guide-contents a[href="#electron-energy"]').click();
  await expect(
    page.getByRole('heading', {
      name: 'Does constant electron energy mean constant temperature?',
      exact: true,
    }),
  ).toBeVisible();
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the electron-energy answer', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open', '');
  await answer.locator('summary').click();
  await expect(answer.getByRole('cell', { name: '3.203 eV', exact: true })).toBeVisible();
  await expect(answer).toContainText('ignores the change in potential storage');
  expect(await answer.locator('table').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await expect(
    page.getByRole('link', { name: 'NIST lithium ionization energy', exact: true }),
  ).toHaveAttribute('href', /physics\.nist\.gov.*spectra=Li/);
  await answer.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `output/graduate-electron-energy-lesson-20261130/${info.project.name}-energy.png`,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('changing-capacity equations and power explanation fit each viewport', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-03.html#electron-power-balance');
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the power-balance answer', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open', '');
  await answer.locator('summary').click();
  await expect(answer).toContainText('does not hold Te constant');
  const equations = page.locator('.equation-static');
  await expect(equations).toHaveCount(4);
  for (const equation of await equations.all()) {
    await equation.scrollIntoViewIfNeeded();
    await expect(equation).toBeVisible();
    await expect(equation.locator('math')).toHaveCount(1);
    expect(await equation.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  }
  await expect(page.getByText('coupled charge and thermal study')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'coupled charge and thermal study' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('physical-approximation answer retains limits and links back from model accuracy', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-06.html');
  await page.getByRole('link', { name: 'electrical-response exercise', exact: true }).click();
  await expect(page).toHaveURL(/tutorial-03\.html#electrical-response-regime$/);
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the electrical-response answer', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open', '');
  await answer.locator('summary').click();
  await expect(answer).toContainText('1 − A = −0.2');
  await expect(answer).toContainText('does not bound error in integrated current or heating');
  await expect(answer.getByText('electrical power regime study')).not.toHaveCount(0);
  await expect(answer.getByRole('link', { name: 'electrical power regime study' })).toHaveCount(0);
  await answer.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `output/graduate-electron-energy-lesson-20261130/${info.project.name}-regime.png`,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

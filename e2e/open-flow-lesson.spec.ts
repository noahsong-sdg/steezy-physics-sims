import { test, expect } from '@playwright/test';

test('open-flow lesson connects inventory, outlet momentum and evidence', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-04.html');
  const inventory = page.locator('[data-equation-plot="open-inventory"]');
  await inventory.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const reading = dialog.locator('[data-equation-reading]');
  await expect(reading).toContainText('Vessel inventory: 200');
  await expect(reading).toContainText('Collected product: 200');
  await expect(reading).toContainText('Collected tails: 700');
  await dialog.getByRole('slider', { name: 'Feed rate (atoms/s)', exact: true }).press('Home');
  await expect(reading).toContainText('Vessel inventory: undefined');
  expect(await dialog.locator('[data-equation-chart]').innerHTML()).not.toMatch(/NaN|Infinity/);
  await dialog.getByRole('tab', { name: 'Derivation', exact: true }).click();
  await expect(
    dialog.getByRole('heading', { name: 'Conserve atoms during collection' }),
  ).toBeVisible();
  await expect(dialog.locator('li math')).toHaveCount(4);
  expect(
    await dialog
      .getByRole('tabpanel', { name: 'Derivation', exact: true })
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
  await info.attach('open-inventory-derivation', {
    body: await dialog.screenshot(),
    contentType: 'image/png',
  });
  await dialog.getByRole('button', { name: 'Close equation' }).click();
  await expect(inventory).toBeFocused();
  await page.getByText('Check the continuous-collection account', { exact: true }).click();
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the continuous-collection account', { exact: true }) });
  await expect(answer).toContainText('approximately 45.45%');
  await expect(answer).toContainText('20 atoms/s');
  const momentum = page.locator('[data-equation-plot="outlet-momentum"]');
  await momentum.click();
  await expect(dialog.locator('[data-equation-reading]')).toContainText('Without outlet: 10');
  await dialog.getByRole('slider', { name: 'Drag frequency (s⁻¹)', exact: true }).press('Home');
  await expect(reading).toContainText('With outlet: 5');
  await expect(reading).toContainText('Without outlet: undefined');
  expect(await dialog.locator('[data-equation-chart]').innerHTML()).not.toMatch(/NaN|Infinity/);
  await dialog.getByRole('tab', { name: 'Derivation', exact: true }).click();
  await expect(
    dialog.getByRole('heading', { name: 'Include angular momentum in collected gas' }),
  ).toBeVisible();
  await expect(dialog.locator('li math')).toHaveCount(4);
  expect(
    await dialog
      .getByRole('tabpanel', { name: 'Derivation', exact: true })
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
  await info.attach('outlet-momentum-derivation', {
    body: await dialog.screenshot(),
    contentType: 'image/png',
  });
  await dialog.getByRole('button', { name: 'Close equation' }).click();
  await expect(momentum).toBeFocused();
  await page.getByText('Check the outlet-momentum prediction', { exact: true }).click();
  await expect(page.getByText('phase and transport screen')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'phase and transport screen' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

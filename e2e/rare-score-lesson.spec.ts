import { test, expect } from '@playwright/test';

test('rare-score lesson connects prediction, plot, derivation and evidence', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-07.html');
  await expect(
    page.getByRole('heading', { name: 'Why does a detector score not establish precision?' }),
  ).toBeVisible();
  const trigger = page.locator('[data-equation-plot="batch-precision"]');
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-equation-reading]')).toContainText('100');
  const slider = dialog.getByRole('slider');
  await slider.press('Home');
  await expect(dialog.locator('[data-equation-reading]')).toContainText('undefined');
  await slider.press('End');
  await expect(dialog.locator('[data-equation-reading]')).toContainText('SE / mean: 0');
  expect(await dialog.locator('[data-equation-chart]').innerHTML()).not.toMatch(/NaN|Infinity/);
  await dialog.getByRole('tab', { name: 'Derivation', exact: true }).click();
  await expect(
    dialog.getByRole('heading', { name: 'Estimate uncertainty from independent batches' }),
  ).toBeVisible();
  await expect(dialog.locator('li math')).toHaveCount(4);
  expect(
    await dialog
      .getByRole('tabpanel', { name: 'Derivation', exact: true })
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
  await info.attach('rare-score-derivation', {
    body: await dialog.screenshot(),
    contentType: 'image/png',
  });
  await dialog.getByRole('button', { name: 'Close equation' }).click();
  await expect(trigger).toBeFocused();
  await page.getByText('Check your reasoning', { exact: true }).last().click();
  await expect(
    page.getByText('The mean and estimated standard error both equal 0.2.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('steel sampling study')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'steel sampling study' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

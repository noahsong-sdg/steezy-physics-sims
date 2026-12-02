import { test, expect } from '@playwright/test';

test('recorded engineering scenarios stay distinct from live controls', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?level=2');
  await page
    .getByRole('combobox', { name: 'Select a machine', exact: true })
    .selectOption('source');
  await page.getByRole('button', { name: 'Target', exact: true }).click();
  await page.locator('.target-references > summary').click();
  const panel = page.locator('#target-engineering-reference');
  await panel.locator(':scope > summary').click();
  await expect(panel).toContainText('do not follow the current controls');
  await expect(panel).toContainText('310.6 K');
  await panel.getByLabel('Engineering backing', { exact: true }).selectOption('stainless316');
  await expect(panel).toContainText('317.07 K');
  await expect(panel.locator('svg').first()).toBeVisible();
  expect(await panel.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});

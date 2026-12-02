import { test, expect } from '@playwright/test';

test('reactor explains live, recorded and illustrative model scope', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?level=2');
  await page
    .getByRole('combobox', { name: 'Select a machine', exact: true })
    .selectOption('source');
  await page.getByRole('button', { name: 'Target', exact: true }).click();
  const scope = page.locator('#model-scope');
  await expect(scope).not.toHaveAttribute('open', '');
  await scope.locator(':scope > summary').click();
  await expect(scope).toContainText('Live target');
  await expect(scope).toContainText('Recorded reference');
  await expect(scope).toContainText('illustrative');
  await expect(scope).toContainText('does not establish company hardware performance');
  expect(await scope.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});

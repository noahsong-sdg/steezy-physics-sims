import { test, expect } from '@playwright/test';

test('extraction evidence stays readable with prediction and separate interpretation', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-04.html');
  await page.getByRole('link', { name: /What changes during continuous collection/ }).click();
  await expect(page).toHaveURL(/#continuous$/);
  const summary = page.getByText('Show the retained wall-capture results', { exact: true });
  const results = page.locator('details').filter({ has: summary });
  await expect(results).not.toHaveAttribute('open', '');
  await summary.click();
  await expect(results).toContainText('8.0449% → 8.0805%');
  await expect(results).toContainText('33.5076% → 18.5219%');
  await expect(results).toContainText('initial inventories/s');
  expect(await results.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.getByText('Check the wall-capture interpretation', { exact: true }).click();
  await expect(page.getByText(/Light recovery decreases by approximately 44.7%/)).toBeVisible();
  await expect(page.getByText('wall-capture study')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'wall-capture study' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await results.locator('table').scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `output/extraction-lesson-${info.project.name}.png`,
    fullPage: false,
  });
  const equation = page.locator('.equation-static').last();
  await equation.scrollIntoViewIfNeeded();
  expect(await equation.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({
    path: `output/extraction-equations-${info.project.name}.png`,
    fullPage: false,
  });
  expect(errors).toEqual([]);
});

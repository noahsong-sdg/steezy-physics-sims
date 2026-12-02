import { test, expect } from '@playwright/test';

test('data-window lesson exposes its derivation, prediction, and evidence', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-06.html');
  await page
    .locator('.guide-contents')
    .getByRole('link', { name: 'Can a partial rate pass every numerical check?', exact: true })
    .click();
  await expect(page).toHaveURL(/#data-window$/);
  const heading = page.getByRole('heading', {
    name: 'Can a partial rate pass every numerical check?',
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  const equation = page.locator(
    'math[aria-label="Window rate equals Maxwellian prefactor times the finite energy integral"]',
  );
  await equation.scrollIntoViewIfNeeded();
  await expect(equation).toBeVisible();
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the data-window answer', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open', '');
  await answer.locator('summary').click();
  await expect(answer).toHaveAttribute('open', '');
  await expect(answer).toContainText('cannot bound the missing rate');
  await expect(page.getByText('shared-window rate evidence')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'shared-window rate evidence' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

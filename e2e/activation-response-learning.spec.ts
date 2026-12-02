import { test, expect } from '@playwright/test';

test('continuous response lesson separates numerical closure from physical validation', async ({
  page,
}) => {
  await page.goto('/tutorial-07.html#continuous-activation-response');
  await expect(
    page.getByRole('heading', {
      name: 'Remove the energy-group approximation from reaction rates',
      exact: true,
    }),
  ).toBeVisible();
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the continuous-response answer', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open');
  await answer.locator('summary').click();
  await expect(answer).toContainText(
    'Shared data can produce matching answers with a shared physical error.',
  );
  await expect(answer).toContainText('It does not establish thermal-mesh convergence.');
  await expect(answer).toContainText(
    'product branches, daughter paths, depletion, initial inventory, and deposited decay energy',
  );
  await expect(page.getByRole('link', { name: 'response study', exact: true })).toHaveAttribute(
    'href',
    /graduate-activation-response-20261130\/README\.md$/,
  );
  await expect(page.locator('.katex-error')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

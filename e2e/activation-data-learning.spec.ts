import { test, expect } from '@playwright/test';

test('activation exercise keeps the data conflict and transfer limits visible', async ({
  page,
}) => {
  await page.goto('/tutorial-07.html#activation-data-closure');
  await expect(
    page.getByRole('heading', {
      name: 'Check the activation data before shutdown heat',
      exact: true,
    }),
  ).toBeVisible();
  const rate = page
    .locator('.equation-static')
    .filter({ has: page.locator('annotation').filter({ hasText: 'r_j =' }) });
  await expect(rate.locator('.katex')).toBeVisible();
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the activation data answer', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open');
  await answer.locator('summary').click();
  await expect(answer).toContainText(
    'Normalization can enforce an algebraic sum. It cannot establish physical accuracy.',
  );
  await expect(answer).toContainText('their beam areas and geometries differ');
  const evidence = page.getByRole('link', { name: 'source-data audit', exact: true });
  await expect(evidence).toHaveAttribute(
    'href',
    /\/blob\/[0-9a-f]{40}\/docs\/reviews\/graduate-activation-data-20261130\/README\.md$/,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

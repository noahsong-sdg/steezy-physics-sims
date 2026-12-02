import { test, expect } from '@playwright/test';

test('current-target study separates emission, deposition, and physical limits', async ({
  page,
}) => {
  await page.goto('/tutorial-07.html#current-target-inventory');
  await expect(
    page.getByRole('heading', {
      name: 'Follow the current target from irradiation to delayed heat',
      exact: true,
    }),
  ).toBeVisible();
  for (const [label, text] of [
    [
      'Check the current-target photon answer',
      'The target contribution is part of the assembly total.',
    ],
    ['Check the photon-power calculation', '40.05 nW'],
    ['Check the current-target assessment criteria', 'same-isotope inelastic-isomer production'],
  ]) {
    const answer = page.locator('details').filter({ has: page.getByText(label, { exact: true }) });
    await expect(answer).not.toHaveAttribute('open');
    await answer.locator('summary').click();
    await expect(answer).toContainText(text);
  }
  await expect(
    page.getByRole('link', { name: 'current-target report', exact: true }),
  ).toHaveAttribute('href', /graduate-current-inventory-20261130\/README\.md$/);
  await expect(page.locator('.katex-error')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

import { test, expect } from '@playwright/test';

test('electron shape lesson separates mean energy from rate evidence', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-06.html');
  const heading = page.getByRole('heading', {
    name: 'Does mean electron energy determine the reaction rate?',
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  const answer = page
    .locator('details')
    .filter({ has: page.getByText('Check the electron-distribution prediction', { exact: true }) });
  await expect(answer).not.toHaveAttribute('open', '');
  await answer.locator('summary').click();
  await expect(answer.getByRole('cell', { name: '10.49', exact: true })).toBeVisible();
  await expect(answer).toContainText(
    'These are assumed distribution examples, not measured lithium plasma rates or bounds on possible rates.',
  );
  await expect(page.getByText('distribution-shape study')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'distribution-shape study' })).toHaveCount(0);
  const section = page.locator('main');
  await expect(section.locator('math')).toHaveCount(4);
  await expect(section.locator('math').first()).toBeVisible();
  await expect(section).not.toContainText('$$');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await section.locator('math').first().scrollIntoViewIfNeeded();
  await info.attach('electron-shape-equations', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  await answer.scrollIntoViewIfNeeded();
  await info.attach('electron-shape-lesson', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  expect(errors).toEqual([]);
});

import { test, expect } from '@playwright/test';

test('source iteration lesson fits and reveals reasoning on each viewport', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-07.html');
  await page
    .getByRole('heading', { name: 'Why is source iteration not physical time?', exact: true })
    .scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('heading', { name: 'Why is source iteration not physical time?', exact: true }),
  ).toBeVisible();
  const equations = page.locator('.equation-static');
  expect(await equations.count()).toBeGreaterThanOrEqual(2);
  for (const equation of [equations.nth(0), equations.nth(1)]) {
    await expect(equation.locator('math')).toHaveCount(1);
    expect(await equation.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  }
  const summary = page.getByText('Check the iteration answers', { exact: true });
  await summary.click();
  await expect(
    page.getByText('The earlier sum is 20 and the later sum is 90.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('The mean changes from 0.2 to 0.3.', { exact: false })).toBeVisible();
  await expect(page.getByText('native stage trace')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'native stage trace' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('integration-ray prediction answers work on each viewport', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-07.html');
  const heading = page.getByRole('heading', {
    name: 'Is an integration ray a physical neutron?',
    exact: true,
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  await page.getByText('Check the sampling answers', { exact: true }).click();
  await expect(
    page.getByText('The specified physical source rate stays fixed.', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText('The incoming angular flux must become zero.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('boundary-path assessment')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'boundary-path assessment' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('rare-path evidence and prediction answers fit each viewport', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-07.html');
  const heading = page.getByRole('heading', {
    name: 'Can one rare path affect several iterations?',
    exact: true,
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  await page.getByText('Check the rare-path answers', { exact: true }).click();
  await expect(
    page.getByText('The largest-score share is 101/200 = 50.5%.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('source-connected ray study')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'source-connected ray study' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('point-source support predictions fit and reveal on each viewport', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-07.html');
  const heading = page.getByRole('heading', {
    name: 'Does a point input guarantee a point-source calculation?',
    exact: true,
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  await page.getByText('Check the source-shape answers', { exact: true }).click();
  await expect(page.getByText('Volume falls by a factor of eight', { exact: false })).toBeVisible();
  await expect(page.getByText('local source-mesh study')).not.toHaveCount(0);
  await expect(page.getByRole('link', { name: 'local source-mesh study' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

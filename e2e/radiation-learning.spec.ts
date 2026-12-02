import { test, expect } from '@playwright/test';

test('radiation prediction exercise fits and opens on each viewport', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-03.html');
  const heading = page.getByRole('heading', {
    name: 'Does emitted light equal cooling?',
    exact: true,
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  await page.getByText('Check the radiation answers', { exact: true }).click();
  await expect(
    page.getByText('The volume mean is 0.1 × 0.2 + 0.9 × 0.6 = 0.56.', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'surface-grid assessment', exact: true }),
  ).toHaveAttribute('href', /graduate-two-level-mesh-20261130/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('occupation prediction reveals reasoning and evidence on each viewport', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-03.html');
  const heading = page.getByRole('heading', {
    name: 'Can prescribed light change the populations?',
    exact: true,
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  const summary = page.getByText('Check the occupation answers', { exact: true });
  await expect(summary.locator('..')).toHaveJSProperty('open', false);
  await summary.click();
  await expect(
    page.getByText('The upper fraction is 3/(1+4) = 0.6.', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'prescribed-radiation study', exact: true }),
  ).toHaveAttribute('href', /graduate-prescribed-radiation-20261130/);
  await expect(
    page.getByRole('link', { name: 'Einstein-rate derivation', exact: true }),
  ).toHaveAttribute('href', 'https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('solver balance exercise reveals answers without overflow', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-03.html');
  const heading = page.getByRole('heading', {
    name: 'Does solver success prove population balance?',
    exact: true,
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  const summary = page.getByText('Check the solver answers', { exact: true });
  await expect(summary.locator('..')).toHaveJSProperty('open', false);
  await summary.click();
  await expect(page.getByText('At R=0.943, I/O is about 34.1.', { exact: false })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'bounded three-level reference', exact: true }),
  ).toHaveAttribute('href', /graduate-three-level-reference-20261130/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('agreement exercise keeps answers closed and evidence visible', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tutorial-03.html');
  const heading = page.getByRole('heading', {
    name: 'Can two agreeing solvers share a mesh error?',
    exact: true,
  });
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();
  const summary = page.getByText('Check the agreement answers', { exact: true });
  await expect(summary.locator('..')).toHaveJSProperty('open', false);
  await summary.click();
  await expect(
    page.getByText('The solvers can share the same discretization error.', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'coupled multilevel mesh study', exact: true }),
  ).toHaveAttribute('href', /graduate-three-level-native-20261130/);
  await expect(
    page.getByText('The local population change is 1.40e−4, above its 1e−4 limit.', {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: '64/128-cell follow-up', exact: true }),
  ).toHaveAttribute('href', /FINE-RESULT.md/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

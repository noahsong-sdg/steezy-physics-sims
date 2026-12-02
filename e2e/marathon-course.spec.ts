import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('existing tutorials contain practice, shared progress, evidence and review', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/learn.html');
  await expect(page.locator('a[href="/marathon-course.html"]')).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Marathon centrifuge reading' })
    .getByRole('link', { name: 'Start the tutorial', exact: true })
    .click();
  await page.getByRole('link', { name: 'Practice and evidence', exact: true }).click();
  const map = page.getByText('System map: inputs, outputs, and missing evidence', { exact: true });
  await map.click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  await map.click();
  await page.getByLabel('Processing inventory doubles.').check();
  await page.getByLabel(/Assume B = 0.2/).fill('30');
  await page.getByRole('button', { name: 'Check prediction and calculation' }).click();
  await expect(page.getByText('Review the units and calculation.', { exact: true })).toBeVisible();
  await page.getByLabel(/Assume B = 0.2/).fill('300');
  await page.getByRole('button', { name: 'Check prediction and calculation' }).click();
  await page.reload();
  await expect(page.getByLabel(/Assume B = 0.2/)).toHaveValue('300');
  await page.goto('/guide.html#practice-rotation');
  await expect(page.getByText(/1 of 10 tutorial checks passed/)).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Zweben, Gueroult and Fisch/ }).last(),
  ).toHaveAttribute('href', /Zweben_PMF_POP18.pdf/);
  await page.goto('/tutorial-06.html#practice-review');
  await page
    .getByLabel(/Trace one lithium atom/)
    .fill('Enrichment changes composition. Breeding changes nuclei.');
  await page.reload();
  await expect(page.getByLabel(/Trace one lithium atom/)).toHaveValue(
    /Enrichment changes composition/,
  );
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export answers and review notes' }).click();
  const download = await downloadPromise;
  const exported = JSON.parse(readFileSync((await download.path())!, 'utf8'));
  expect(exported.lessonChecks[0].passed).toBe(true);
  expect(exported.notes.architecture).toContain('Breeding changes nuclei.');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test('practice opens inside the existing app reader', async ({ page }) => {
  await page.goto('/?level=2');
  await page.getByRole('button', { name: 'Docs & tutorials', exact: true }).click();
  const reader = page.frameLocator('iframe').first();
  await reader
    .getByRole('navigation', { name: 'Marathon centrifuge reading' })
    .getByRole('link', { name: 'Start the tutorial', exact: true })
    .click();
  await reader.getByRole('link', { name: 'Practice and evidence', exact: true }).click();
  await expect(
    reader.getByRole('heading', { name: 'Practice and evidence', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Select a machine', exact: true })).toBeVisible();
});

test('old course links reach the matching tutorial without losing saved answers', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'mass-spinner.marathon-course',
      JSON.stringify({
        edition: 'marathon-2026-11-28-v1',
        answers: { systems: { choice: 0, value: '300' } },
        notes: { claim: 'Saved before integration' },
      }),
    ),
  );
  await page.goto('/marathon-course.html#heat');
  await expect(page).toHaveURL(/tutorial-03.html#practice-heat$/);
  await expect(page.getByText(/1 of 10 tutorial checks passed/)).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Derive a thermal constraint', exact: true }),
  ).toBeVisible();
});

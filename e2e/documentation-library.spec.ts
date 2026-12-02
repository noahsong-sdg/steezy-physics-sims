import { test, expect } from '@playwright/test';
test('library previews lead to a machine and supporting studies stay separate', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/learn.html');
  await expect(
    page.locator('.study-header').getByRole('link', { name: 'atom planetarium', exact: true }),
  ).toBeVisible();
  await expect(page.locator('main>section>h2')).toHaveText([
    'General documentation',
    'Models and tutorials',
  ]);
  await expect(page.locator('.model-preview')).toHaveCount(3);
  expect(
    await page
      .locator('.machine-selector option')
      .evaluateAll((nodes) =>
        nodes
          .filter((node) => !(node as HTMLOptionElement).hidden)
          .map((node) => (node as HTMLOptionElement).value),
      ),
  ).toEqual(['', 'centrifuge', 'source', 'antares']);
  const boxes = await page.locator('.study-header a,.study-header select').evaluateAll((nodes) =>
    nodes.map((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
    }),
  );
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i],
        b = boxes[j];
      expect(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y).toBe(true);
    }
  for (const image of await page.locator('.model-preview img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
  }
  await expect(page.locator('#project-practice,table,iframe')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await info.attach('clean-documentation-library', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
  await page.getByRole('link', { name: 'Supporting studies and research', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Supporting studies and research');
  await expect(
    page.getByRole('link', { name: 'Single-particle mass filter', exact: true }),
  ).toBeVisible();
  await page.goto('/learn.html#project-practice');
  await expect(page).toHaveURL(/\/studies(?:\.html)?#project-practice$/);
  await expect(page.locator('[data-model-case]')).toBeVisible();
  await page.goto('/learn.html');
  await page.getByRole('link', { name: 'Open Antares', exact: true }).click();
  await expect(page).toHaveURL(/\/antares(?:\.html)?$/);
  expect(errors).toEqual([]);
});

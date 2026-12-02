import { test, expect, type Route } from '@playwright/test';

test('kept material profiles use common physical axes and hide failed current records', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  const select = page.locator('#transport-select');
  await expect(select).toBeEnabled({ timeout: 30000 });
  await page.locator('#transport-comparison summary').click();
  await page.locator('#transport-keep-profile').click();
  await select.selectOption('l24');
  await expect(select).toBeEnabled({ timeout: 30000 });
  const result = page.locator('#transport-comparison-result');
  await expect(result).toBeVisible();
  const table = page.locator('#transport-comparison-parameters table');
  await expect(table).toContainText('864');
  await expect(table).toContainText('1728');
  await expect(page.locator('#transport-comparison-profile')).toHaveAccessibleName(
    /common angstrom and kelvin axes/,
  );
  const widths = await page
    .locator('#transport-comparison-profile g > path:first-child')
    .evaluateAll((paths) => paths.map((path) => (path as SVGGraphicsElement).getBBox().width));
  expect(widths[1] / widths[0]).toBeGreaterThan(1.9);
  expect(widths[1] / widths[0]).toBeLessThan(2.1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  let capture!: (route: Route) => void;
  const intercepted = new Promise<Route>((resolve) => {
    capture = resolve;
  });
  await page.route('**/data/antares-sic-transport-l24-fixed-width.json', (route) => {
    capture(route);
  });
  await select.selectOption('l24fixed');
  const request = await intercepted;
  await expect(page.locator('#transport-figures')).toBeHidden();
  await expect(result).toBeHidden();
  await expect(page.locator('#transport-keep-profile')).toBeDisabled();
  await request.fulfill({ status: 503, body: 'Unavailable' });
  await expect(page.locator('#transport-comparison-status')).toContainText('could not be loaded');
  await expect(page.locator('#transport-figures')).toBeHidden();
  await expect(result).toBeHidden();
  await expect(page.locator('#transport-comparison-status')).toContainText(
    'Kept: 12 cells / 30 ps',
  );
  await page.locator('#transport-clear-profile').click();
  await expect(page.locator('#transport-comparison-status')).not.toContainText('Kept:');
});

test('selected transport calculation exposes both paths and updates with the record', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  const select = page.locator('#transport-select');
  await expect(select).toBeEnabled({ timeout: 30000 });
  await page.locator('#transport-worked-calculation > summary').click();
  const terms = page.locator('#transport-worked-terms');
  await expect(terms).toContainText('1 eV/ps = 1.602176634 × 10⁻⁷ W');
  await expect(terms).toContainText('Path 1:');
  await expect(terms).toContainText('Path 2:');
  await expect(terms).toContainText('P/(2A)');
  await expect(terms).toContainText('4.562');
  await select.selectOption('l12vacancy1920');
  await expect(select).toBeEnabled({ timeout: 30000 });
  await expect(page.locator('#transport-download')).toHaveAttribute(
    'href',
    '/data/antares-sic-transport-l12-carbon-vacancy-1920ps.json',
  );
  await expect(terms).toContainText('4.386');
  await expect(terms).toContainText('mean of the two estimates, not their gradients');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

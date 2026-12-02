import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('live fixed-source worker adds both radiation cases and rejects a changed source', async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?level=2');
  await page
    .getByRole('combobox', { name: 'Select a machine', exact: true })
    .selectOption('source');
  await page.getByRole('button', { name: 'Target', exact: true }).click();
  await page.getByRole('button', { name: 'Use material model', exact: true }).click();
  await expect(page.locator('.coupled-target')).toHaveAttribute('data-status', 'accepted', {
    timeout: 30000,
  });
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  for (const backing of ['copper', 'stainless316']) {
    await page.locator('#coupled-radiation').selectOption(backing);
    await expect(page.locator('.coupled-target')).toHaveAttribute('data-status', 'accepted', {
      timeout: 90000,
    });
    const pending = page.waitForEvent('download');
    await page.locator('#coupled-export').click();
    const download = await pending,
      path = await download.path();
    expect(path).toBeTruthy();
    const result = JSON.parse(await readFile(path!, 'utf8'));
    expect(result.config.radiationBacking).toBe(backing);
    expect(result.config.backingCells).toBe(64);
    expect(result.radiation.backing).toBe(backing);
    expect(result.radiation.maxRelativeSourceDrift).toBeLessThan(1e-6);
    expect(result.final.energy.transportDepositedJ).toBeCloseTo(10 * result.radiation.totalW, 10);
    expect(Math.abs(result.final.energy.thermalResidualJ)).toBeLessThan(1e-6);
    expect(Math.abs(result.final.energy.beamResidualJ)).toBeLessThan(1e-6);
  }
  await page.getByRole('button', { name: 'Close Target', exact: true }).click();
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await page.locator('#fusion-beamEnergyKeV').press('ArrowRight');
  await expect(page.locator('#coupled-export')).toBeDisabled();
  await expect(page.locator('#coupled-status')).toContainText('requires the recorded', {
    timeout: 30000,
  });
  expect(errors).toEqual([]);
});

test('SALAMANDER reference shows both recorded backing cases and their combined-heating curves', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?level=2');
  await page
    .getByRole('combobox', { name: 'Select a machine', exact: true })
    .selectOption('source');
  await page.getByRole('button', { name: 'Target', exact: true }).click();
  await page.locator('.target-references > summary').click();
  const reference = page.locator('#salamander-reference');
  await reference.locator(':scope > summary').click();
  await expect(reference).toContainText('do not follow the current controls');
  await expect(reference).toContainText('select Radiation heating in Settings');
  await expect(reference).toContainText('183.46 µW');
  await expect(reference.locator('svg').first()).toBeVisible();
  await reference.getByLabel('Recorded backing', { exact: true }).selectOption('stainless316');
  await expect(reference).toContainText('211.4 µW');
  const plot = reference.locator('svg').first();
  await plot.scrollIntoViewIfNeeded();
  await expect(plot).toBeInViewport();
  await plot.focus();
  await page.keyboard.press('End');
  await expect(plot).toBeFocused();
  expect(await reference.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  const response = await page.request.get('/marathon-reference/salamander-beam-target.json');
  expect(response.ok()).toBe(true);
  const data = await response.json();
  expect(data.qualified).toBe(true);
  expect(data.cases).toHaveLength(2);
  expect(data.cases.every((c: any) => c.controllerTemperatureBudgetK < 0.001)).toBe(true);
  await info.attach('salamander-recorded-reference', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  expect(errors).toEqual([]);
});

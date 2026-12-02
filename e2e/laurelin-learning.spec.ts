import { test, expect } from '@playwright/test';

test('pulse parameters and their response stay available with the teaching path', async ({
  page,
}) => {
  await page.goto('/laurelin.html');
  await expect(page.locator('#parameter-compression')).toBeAttached();
  await page.locator('[data-panel="controls"]').click();
  await expect(page.locator('#controls')).toBeVisible();
  await expect(page.locator('#plots')).toBeVisible();
  await expect(page.locator('#control-response')).toContainText('Peak 3.68 keV');
  await page.locator('#parameter-compression').fill('12');
  await page.locator('#parameter-compression').dispatchEvent('input');
  await expect(page.locator('#control-response')).not.toContainText('Peak 3.68 keV');
  const a = await page.locator('#controls').boundingBox(),
    b = await page.locator('#plots').boundingBox();
  expect(a && b).toBeTruthy();
  expect(a!.x + a!.width <= b!.x + 1 || a!.y + a!.height <= b!.y + 1).toBeTruthy();
  await expect(page.locator('#ledger')).toContainText('Thermal balance residual');
  await expect(page.getByRole('combobox', { name: 'Select a machine', exact: true })).toHaveValue(
    'laurelin',
  );
});

test('pulse practice predicts before comparing and changes the signed energy problem', async ({
  page,
}) => {
  await page.goto('/laurelin.html');
  await page.locator('#pulse-compare').click();
  await expect(page.locator('#pulse-feedback')).toHaveText('Choose a prediction first.');
  await page.locator('#pulse-prediction').selectOption('rise');
  await page.locator('#pulse-compare').click();
  await expect(page.locator('#pulse-feedback')).toContainText('Prediction agrees.');
  await page.locator('#pulse-case-b').click();
  await expect(page.locator('#parameter-compression')).toHaveValue('10');
  await page.locator('#pulse-account-answer').fill('-30');
  await page.locator('#pulse-account-check').click();
  await expect(page.locator('#pulse-account-feedback')).toContainText('Balance agrees:');
  await page.locator('#pulse-account-new').click();
  await expect(page.locator('#pulse-account-answer')).toHaveValue('');
  await page.locator('#pulse-account-answer').fill('-30');
  await page.locator('#pulse-account-check').click();
  await expect(page.locator('#pulse-account-feedback')).toContainText('does not agree');
  await page.locator('[data-pulse-component="dc"]').click();
  await expect(page.locator('#parameter-recoveryEfficiency')).toBeFocused();
  await expect(page.locator('#pulse-component-reading')).toContainText(
    'Fusion electricity is not calculated',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('paused pulse renders after initial sizing, camera orbit, resize, and reset', async ({
  page,
}) => {
  await page.goto('/laurelin.html');
  const canvas = page.locator('#reactor');
  await expect(page.locator('#temperature')).toHaveText('1.00');
  const initial = await canvas.screenshot();
  const distinct = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const copy = document.createElement('canvas');
    copy.width = image.width;
    copy.height = image.height;
    const context = copy.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const colors = new Set<string>(),
      pixels = context.getImageData(0, 0, copy.width, copy.height).data;
    for (let i = 0; i < pixels.length; i += 4 * 47)
      colors.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
    return colors.size;
  }, initial.toString('base64'));
  expect(distinct).toBeGreaterThan(20);
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds!.x + bounds!.width * 0.65, bounds!.y + bounds!.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(bounds!.x + bounds!.width * 0.75, bounds!.y + bounds!.height * 0.45, {
    steps: 6,
  });
  await page.mouse.up();
  expect((await canvas.screenshot()).equals(initial)).toBe(false);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width - 10, height: size.height });
  await page.setViewportSize(size);
  const afterResize = await canvas.screenshot();
  expect(afterResize.length).toBeGreaterThan(10000);
  await page.locator('#home').click();
  expect((await canvas.screenshot()).length).toBeGreaterThan(10000);
  await expect(page.locator('#play')).toHaveText('Play');
});

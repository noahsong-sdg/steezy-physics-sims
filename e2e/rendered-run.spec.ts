import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('calculated run plays in the apparatus and exports the same states for Blender', async ({
  page,
}) => {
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
  const play = page.getByRole('button', { name: 'Play calculated run', exact: true });
  await page.getByLabel('Run playback speed', { exact: true }).selectOption('4');
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.target-snapshot>span')).toHaveText('Beam off', { timeout: 10000 });
  await expect(play).toHaveAttribute('aria-pressed', 'false', { timeout: 10000 });
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export animation data', exact: true }).click();
  const download = await pending;
  const run = JSON.parse(await readFile((await download.path())!, 'utf8'));
  expect(run.schemaVersion).toBe('rendered-beam-run-v2');
  expect(run.frames).toHaveLength(48);
  expect(run.frames.at(-1).beamMarkers).toBe(0);
  expect(run.frames.at(-1).neutronMarkers).toBe(0);
  expect(run.frames.at(-1).timeS).toBe(run.physicalDurationS);
  await page.getByRole('button', { name: 'Rewind calculated run', exact: true }).click();
  await expect(page.locator('#coupled-time')).toHaveValue('0');
  expect(
    await page
      .locator('.target-run-controls')
      .evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
  ).toBe(true);
  expect(errors).toEqual([]);
});

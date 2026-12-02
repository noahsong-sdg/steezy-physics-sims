import { openAntaresComponent } from './antares-course.js';
import { test, expect } from '@playwright/test';

test('component choices and the common plant account require predictions and change with their constraints', async ({
  page,
}) => {
  await page.goto('/antares-reactor.html');
  await openAntaresComponent(page, 'exchanger');
  await page.locator('#component-practice>summary').click();
  await page.locator('.component-decision summary').click();
  await page.locator('[data-decision-apply="0"]').click();
  await expect(page.locator('#lesson-input')).toHaveValue('0.01');
  await expect(page.locator('[data-process-boundary-value]')).toContainText('10');
  await page.locator('.component-decision input[value="0"]').check();
  await page.locator('[data-decision-check]').click();
  await expect(page.locator('[data-decision-feedback]')).toContainText('meets both');
  await page.locator('[data-decision-set]').selectOption('1');
  await expect(page.locator('[data-decision-feedback]')).toBeEmpty();
  await page.locator('.component-decision input[value="0"]').check();
  await page.locator('[data-decision-check]').click();
  await expect(page.locator('[data-decision-feedback]')).toContainText('fails at least one');
  await page.locator('.component-decision input[value="1"]').check();
  await expect(page.locator('[data-decision-feedback]')).toContainText('Choice changed');
  await page.locator('[data-decision-check]').click();
  await expect(page.locator('[data-decision-feedback]')).toContainText('meets both');
  await page.locator('.plant-account summary').click();
  await expect(page.locator('[data-account-result]')).toBeHidden();
  await page.locator('[data-account-check]').click();
  await expect(page.locator('[data-account-feedback]')).toContainText('finite prediction');
  await page.locator('[data-account-answer]').fill('17.5');
  await page.locator('[data-account-check]').click();
  await expect(page.locator('[data-account-feedback]')).toContainText('agrees');
  await expect(page.locator('[data-account-result]')).toContainText('100 = 17.5 + 75 + 2.5 + 5 kW');
  await page.locator('[data-account-answer]').fill('99');
  await expect(page.locator('[data-account-result]')).toBeHidden();
  await page.locator('[data-account-case]').selectOption('1');
  await expect(page.locator('[data-account-answer]')).toBeEmpty();
  await page.locator('[data-account-answer]').fill('21.44');
  await page.locator('[data-account-check]').click();
  await expect(page.locator('[data-account-feedback]')).toContainText('agrees');
  await expect(page.locator('#onboarding-earned')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('plant stages connect the diagram, component experiment, and worked cases', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/antares-reactor.html');
  await page.locator('#reactor-sequence>summary').click();
  await page.locator('#component-practice>summary').click();
  await page.locator('[data-system-stage="pipes"]').click();
  await expect(page.locator('#lesson-title')).toHaveText(
    'Calculate the vapor flow needed to carry heat',
  );
  await expect(page.locator('#lesson-title')).toHaveText(
    'Calculate the vapor flow needed to carry heat',
  );
  await expect(page.locator('[data-system-region="pipes"]')).toHaveClass(/is-active/);
  await expect(page.locator('[data-system-region="generator"]')).not.toHaveClass(/is-active/);
  await expect(page.locator('[data-system-stage="pipes"]')).toBeInViewport();
  await page.locator('#system-open-experiment').click();
  await expect(page.locator('#component-lesson')).toBeFocused();
  await expect(page.locator('#lesson-title')).toBeInViewport();
  await page.locator('[data-process-step="1"]').click();
  await expect(page.locator('[data-process-step="1"]')).toBeFocused();
  await expect(page.locator('[data-process-step="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-process-reading]')).toContainText('capillary pressure');
  await page.locator('[data-process-step="2"]').click();
  await expect(page.locator('[data-process-step="2"]')).toBeFocused();
  await expect(page.locator('[data-process-reading]')).toContainText(
    'no capillary, sonic, or boiling limit',
  );
  for (const [index, input, output] of [
    ['0', '250', '62.5'],
    ['1', '1000', '250'],
  ] as const) {
    await page.locator(`[data-process-case="${index}"]`).click();
    await expect(page.locator('#lesson-input')).toHaveValue(input);
    await expect(page.locator('#lesson-result')).toHaveText(output);
    await expect(page.locator('[data-process-output]')).toContainText(
      `Transferred heat: ${input} W. Vapor flow / mg/s: ${output}.`,
    );
    await expect(page.locator('#lesson-plot circle.current')).toHaveCount(1);
  }
  await expect(page.locator('[data-process-pair]')).toBeVisible();
  await expect(page.locator('[data-process-pair] tbody tr')).toHaveText(['25062.5', '1000250']);
  await expect(page.locator('[data-process-pair]')).toContainText(
    'does not calculate the heat-pipe capacity',
  );
  await page.locator('#lesson-input').fill('500');
  await expect(page.locator('[data-process-case][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('[data-process-pair]')).toBeVisible();
  // A component selection and a flow selection must update the same map state.
  await openAntaresComponent(page, 'exchanger');
  await page.locator('#component-practice>summary').click();
  await expect(page.locator('[data-system-stage="exchanger"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('[data-process-step="0"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-process-pair]')).toBeHidden();
  await page.locator('#flow-position').fill('0.7');
  await expect(page.locator('[data-system-stage="cycle"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#lesson-title')).toHaveText(
    'Find the upper bound on heat-to-work conversion',
  );
  await expect(page.locator('#lesson-title')).toHaveText(
    'Find the upper bound on heat-to-work conversion',
  );
  await expect(page.locator('[data-system-region="compressor"]')).toHaveClass(/is-active/);
  await expect(page.locator('[data-system-route="reject"]')).toHaveClass(/is-active/);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('thermal steps change real controls and preserve the engineering reasoning check', async ({
  page,
}) => {
  await page.goto('/antares-materials.html');
  await expect(page.locator('#thermal-process-reading')).toContainText('0.00200 K/W');
  await expect(page.locator('#thermal-process-reading')).toContainText('900.0 K');
  await page.locator('[data-thermal-process="1"]').click();
  await expect(page.locator('[data-thermal-process="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#thermal-process-reading')).toContainText('31.25 kW');
  await expect(page.locator('#thermal-path svg [data-thermal-region="engine"]')).toHaveClass(
    /is-process-active/,
  );
  await expect(page.locator('.thermal-mobile-path [data-thermal-region="engine"]')).toHaveClass(
    /is-process-active/,
  );
  await page.locator('#thermal-process-experiment').click();
  await expect(page.locator('#thermal-hot')).toHaveValue('900');
  await expect(page.locator('#thermal-process-reading')).toContainText('33.33 kW');
  await expect(page.locator('#thermal-work-svg')).toHaveText('Work ≤ 33.33 kW');
  await page.locator('[data-thermal-process="2"]').click();
  await page.locator('#thermal-process-experiment').click();
  await expect(page.locator('#thermal-k')).toHaveValue('40');
  await expect(page.locator('#thermal-hot')).toHaveValue('850');
  await expect(page.locator('#thermal-spread')).toHaveValue('25');
  await expect(page.locator('[data-thermal-candidate="a"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('#thermal-process-reading')).toContainText('83.3 K');
  await expect(page.locator('#onboarding-earned')).toHaveCount(0);
  await page.locator('[data-thermal-process="0"]').click();
  await page.locator('#thermal-process-experiment').click();
  await expect(page.locator('#thermal-k')).toHaveValue('25');
  await expect(page.locator('#thermal-process-reading')).toContainText('0.00400 K/W');
  await expect(page.locator('#thermal-process-reading')).toContainText('1050.0 K');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

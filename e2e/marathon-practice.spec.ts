import { test, expect } from '@playwright/test';

test('Marathon practice connects delay, constrained beam choices, and numerical evidence', async ({
  page,
}) => {
  await page.goto('/tutorial-05.html');
  const fuel = page.locator('[data-practice-topic="fuel"]');
  await fuel.locator(':scope > summary').click();
  await fuel.locator('[data-fuel-answer]').fill('7.2');
  await fuel.locator('[data-fuel-check]').click();
  await expect(fuel.locator('[data-fuel-feedback]')).toContainText('calculation agrees');
  await fuel.locator('[data-fuel-answer]').fill('999');
  await expect(fuel.locator('[data-fuel-feedback]')).not.toContainText('calculation agrees');
  await fuel.locator('[data-fuel-check]').click();
  await expect(fuel.locator('[data-fuel-feedback]')).toContainText(
    'Calculate the largest supply deficit',
  );
  await fuel.locator('[data-fuel-answer]').fill('7.2');
  await fuel.locator('[data-fuel-check]').click();
  await expect(fuel.locator('[data-fuel-feedback]')).toContainText('calculation agrees');
  await fuel.locator('[data-fuel="delayDays"]').fill('10');
  await expect(fuel.locator('[data-fuel-feedback]')).not.toContainText('calculation agrees');
  await fuel.locator('[data-fuel-answer]').fill('12.9');
  await fuel.locator('[data-fuel-check]').click();
  await expect(fuel.locator('[data-fuel-feedback]')).toContainText('calculation agrees');
  await fuel.locator('[data-fuel="burnFraction"]').fill('0');
  await expect(fuel.locator('[data-fuel-result]')).toBeEmpty();
  await expect(fuel.locator('[data-fuel-feedback]')).toContainText(
    'Burn fraction must exceed zero',
  );

  await page.goto('/tutorial-07.html');
  const beam = page.locator('[data-practice-topic="beam"]');
  await beam.locator(':scope > summary').click();
  await beam.locator('[data-beam-answer]').selectOption('B');
  await beam.locator('[data-beam-check]').click();
  await expect(beam.locator('[data-beam-feedback]')).toContainText('Feasible cases: B');
  await beam.locator('[data-beam-next]').click();
  await expect(beam.locator('[data-beam-answer]')).toHaveValue('');
  await beam.locator('[data-beam-answer]').selectOption('A');
  await beam.locator('[data-beam-check]').click();
  await expect(beam.locator('[data-beam-feedback]')).toContainText('Feasible cases: A');
  await beam.locator('[data-beam-next]').click();
  await beam.locator('[data-beam-answer]').selectOption('none');
  await beam.locator('[data-beam-check]').click();
  await expect(beam.locator('[data-beam-feedback]')).toContainText('Feasible cases: none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);

  await page.goto('/tutorial-06.html');
  const checks = page.locator('[data-practice-topic="checks"]');
  await checks.locator(':scope > summary').click();
  await checks.locator('[data-refine-answer]').fill('0.96');
  await checks.locator('[data-refine-claim]').selectOption('numeric');
  await checks.locator('[data-refine-check]').click();
  await expect(checks.locator('[data-refine-feedback]')).toContainText(
    'does not resolve measurement disagreement',
  );
  await checks.locator('[data-refine-claim]').selectOption('validated');
  await expect(checks.locator('[data-refine-feedback]')).toContainText('Answer changed');
});

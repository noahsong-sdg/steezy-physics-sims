import { test, expect } from '@playwright/test';

test('process studies expose predictions, plots, derivations, and limits', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const lesson of [
    {
      url: '/tutorial-04.html',
      id: 'process-study',
      answer: 'Check the process answer',
      plots: ['process-product', 'ion-loss-floor', 'stationary-charge'],
    },
    {
      url: '/tutorial-07.html',
      id: 'operating-study',
      answer: 'Check the operating answer',
      plots: ['target-forcing-screen', 'activation-operating-study'],
    },
  ]) {
    await page.goto(lesson.url);
    await page.locator(`.guide-contents a[href="#${lesson.id}"]`).click();
    await expect(page.locator(`#${lesson.id}`)).toBeInViewport();
    const answer = page
      .locator('details')
      .filter({ has: page.getByText(lesson.answer, { exact: true }) });
    await expect(answer).not.toHaveAttribute('open', '');
    for (const id of lesson.plots) {
      await page.locator(`[data-equation-plot="${id}"]`).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const path = dialog.locator('.equation-line-0');
      await expect(path).toHaveAttribute('d', /^M/);
      const slider = dialog.getByRole('slider').first();
      await slider.press('Home');
      const first = await dialog.locator('[data-equation-reading]').innerText();
      await slider.press('End');
      await expect(dialog.locator('[data-equation-reading]')).not.toHaveText(first);
      await dialog.getByRole('tab', { name: 'Derivation', exact: true }).click();
      await expect(
        dialog
          .getByRole('tabpanel', { name: 'Derivation', exact: true })
          .locator('li math')
          .first(),
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Close equation' }).click();
    }
    await answer.locator('summary').click();
    await expect(answer).toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  for (const [url, label] of [
    ['/tutorial-04.html', 'Check the discharge and wall answer'],
    ['/tutorial-07.html', 'Check the combined-heating answer'],
    ['/tutorial-04.html', 'Check the charge-trajectory answer'],
    ['/tutorial-04.html', 'Check the power-port answer'],
    ['/tutorial-04.html', 'Check the current-drive answer'],
    ['/tutorial-04.html', 'Check the wall-energy and temperature answer'],
    ['/tutorial-04.html', 'Check the stationary compatibility answer'],
    ['/tutorial-07.html', 'Check the target evidence-priority answer'],
    ['/tutorial-07.html', 'Check the joint-operating answer'],
    ['/tutorial-07.html', 'Check the joint-nuclear answer'],
  ]) {
    await page.goto(url);
    const answer = page.locator('details').filter({ has: page.getByText(label, { exact: true }) });
    await expect(answer).not.toHaveAttribute('open', '');
    await answer.locator('summary').click();
    await expect(answer).toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  expect(errors).toEqual([]);
});

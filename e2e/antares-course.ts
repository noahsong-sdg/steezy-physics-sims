import { expect, type Page } from '@playwright/test';
export async function openAntaresComponent(page: Page, id: string) {
  if (!/antares-reactor(?:\.html)?$/.test(new URL(page.url()).pathname))
    await page.goto('/antares-reactor.html');
  await page.locator('#reactor-component').selectOption(id);
  await expect(page.locator('#reactor-component')).toHaveValue(id);
}

import {test,expect} from '@playwright/test';

test('isomer and beta study keeps physical limits visible',async({page})=>{
 await page.goto('/tutorial-07.html#isomer-beta-evidence');
 await expect(page.getByRole('heading',{name:'Test missing states and charged decay heat',exact:true})).toBeVisible();
 for(const [label,text] of [
  ['Check the missing-isomer answer','fails the steel criterion'],
  ['Check the beta-deposition answer','51.39%'],
  ['Check the isomer and beta assessment criteria','physical qualification and app admission remain false'],
 ]){
  const answer=page.locator('details').filter({has:page.getByText(label,{exact:true})});
  await expect(answer).not.toHaveAttribute('open');await answer.locator('summary').click();
  await expect(answer).toContainText(text);
 }
 await expect(page.getByRole('link',{name:'isomer and electron report',exact:true})).toHaveAttribute('href',/graduate-isomer-electron-20261201\/README\.md$/);
 await expect(page.locator('.katex-error')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('scattering extension keeps new evidence and incomplete convergence visible',async({page})=>{
 await page.goto('/tutorial-07.html#scattered-beta-evidence');
 await expect(page.getByRole('heading',{name:'Check product data and scattered beta heat',exact:true})).toBeVisible();
 for(const [label,text] of [
  ['Check the product-data prediction','3.148 barns'],
  ['Check the scattering prediction','complete convergence gate therefore remains open'],
  ['Check the scattering assessment criteria','No new coupled temperature result'],
 ]){
  const answer=page.locator('details').filter({has:page.getByText(label,{exact:true})});
  await expect(answer).not.toHaveAttribute('open');await answer.locator('summary').click();
  await expect(answer).toContainText(text);
 }
 await expect(page.getByRole('link',{name:'product-data and scattering study',exact:true})).toHaveAttribute('href',/graduate-activation-scattering-20261201\/README\.md$/);
 await expect(page.getByRole('heading',{name:'Read the later precision check',exact:true})).toBeVisible();
 await expect(page.locator('body')).toContainText('Livermore convergence, material validation, and recipient-depth thermal replay remain open.');
 const precision=page.locator('details').filter({has:page.getByText('Check your answer',{exact:true})}).filter({hasText:'Adding both estimates counts the same source twice.'});
 await expect(precision).not.toHaveAttribute('open');await precision.locator('summary').click();
 await expect(precision).toContainText('They do not compare its material properties with measurements.');
 await expect(page.locator('.katex-error')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

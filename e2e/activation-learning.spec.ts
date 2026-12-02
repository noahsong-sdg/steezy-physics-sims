import {test,expect} from '@playwright/test';

test('activation exercise keeps the data conflict and transfer limits visible',async({page})=>{
 await page.goto('/tutorial-07.html#activation-data-closure');
 await expect(page.getByRole('heading',{name:'Check the activation data before shutdown heat',exact:true})).toBeVisible();
 const rate=page.locator('.equation-static').filter({has:page.locator('annotation').filter({hasText:'r_j ='})});
 await expect(rate.locator('.katex')).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the activation data answer',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');
 await answer.locator('summary').click();
 await expect(answer).toContainText('Normalization can enforce an algebraic sum. It cannot establish physical accuracy.');
 await expect(answer).toContainText('their beam areas and geometries differ');
 const evidence=page.getByRole('link',{name:'source-data audit',exact:true});
 await expect(evidence).toHaveAttribute('href',/\/blob\/[0-9a-f]{40}\/docs\/reviews\/graduate-activation-data-20261130\/README\.md$/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('continuous response lesson separates numerical closure from physical validation',async({page})=>{
 await page.goto('/tutorial-07.html#continuous-activation-response');
 await expect(page.getByRole('heading',{name:'Remove the energy-group approximation from reaction rates',exact:true})).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the continuous-response answer',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');
 await answer.locator('summary').click();
 await expect(answer).toContainText('Shared data can produce matching answers with a shared physical error.');
 await expect(answer).toContainText('It does not establish thermal-mesh convergence.');
 await expect(answer).toContainText('product branches, daughter paths, depletion, initial inventory, and deposited decay energy');
 await expect(page.getByRole('link',{name:'response study',exact:true})).toHaveAttribute('href',/graduate-activation-response-20261130\/README\.md$/);
 await expect(page.locator('.katex-error')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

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
 await expect(page.locator('.katex-error')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('current-target study separates emission, deposition, and physical limits',async({page})=>{
 await page.goto('/tutorial-07.html#current-target-inventory');
 await expect(page.getByRole('heading',{name:'Follow the current target from irradiation to delayed heat',exact:true})).toBeVisible();
 for(const [label,text] of [
  ['Check the current-target photon answer','The target contribution is part of the assembly total.'],
  ['Check the photon-power calculation','40.05 nW'],
  ['Check the current-target assessment criteria','same-isotope inelastic-isomer production'],
 ]){
  const answer=page.locator('details').filter({has:page.getByText(label,{exact:true})});
  await expect(answer).not.toHaveAttribute('open');
  await answer.locator('summary').click();
  await expect(answer).toContainText(text);
 }
 await expect(page.getByRole('link',{name:'current-target report',exact:true})).toHaveAttribute('href',/graduate-current-inventory-20261130\/README\.md$/);
 await expect(page.locator('.katex-error')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

import {test,expect} from '@playwright/test';

test.use({deviceScaleFactor:1});
test('sharing closes and plot scales and learning tools follow their context',async({page},info)=>{
 test.setTimeout(240_000);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}}));
 await page.goto('/?level=2');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await page.locator('#share-playground').click();await expect(page.locator('#share-status')).toContainText('Run link copied');
 await page.getByRole('button',{name:'Close link',exact:true}).click();await expect(page.locator('#share-link')).toBeHidden();
 await page.locator('#share-playground').click();await expect(page.locator('#share-link')).toBeVisible();
 await page.keyboard.press('Escape');await expect(page.locator('#share-dismiss')).toBeHidden();await expect(page.locator('#share-status')).toBeEmpty();
 expect(await page.locator('#fuel-motion-mode option').evaluateAll(options=>options.filter(o=>!(o as HTMLOptionElement).hidden).map(o=>o.textContent))).toEqual(['Coupled run','Equilibrium reference']);
 await page.locator('#fuel-motion-time').press('End');
 await page.getByRole('button',{name:'Plots',exact:true}).click();await page.locator('#fuel-plot').selectOption('separation');
 await expect(page.locator('#fuel-plots [data-axis="right"]')).toHaveCount(5);
 await expect(page.locator('#fuel-plots figcaption').first()).toContainText('separate vertical scales');
 await page.locator('#fuel-separate-scales').uncheck();await expect(page.locator('#fuel-plots [data-axis="right"]')).toHaveCount(0);
 await page.locator('#fuel-plot').selectOption('heat');await expect(page.locator('#fuel-learning-comparisons')).toBeHidden();await expect(page.locator('#fuel-equilibrium-calculator')).toBeHidden();
 await page.locator('#fuel-plot').selectOption('composition');await expect(page.locator('#fuel-learning-comparisons')).toBeVisible();await expect(page.locator('#fuel-equilibrium-calculator')).toBeVisible();
 await page.locator('#fuel-plot').selectOption('cut');await expect(page.locator('#fuel-equilibrium-calculator')).toBeHidden();
 await page.locator('#fuel-separate-scales').check();await expect(page.locator('#fuel-plots [data-axis="right"]')).toHaveCount(5);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.locator('#fuel-plot').selectOption('separation');
 await page.locator('#fuel-plots > .live-plots svg').first().scrollIntoViewIfNeeded();
 await info.attach('labelled-scales',{body:await page.locator('#window-plots').screenshot(),contentType:'image/png'});
 expect(errors).toEqual([]);
});

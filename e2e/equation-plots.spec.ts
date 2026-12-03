import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {equationDerivations} from '../src/apps/marathon/course/equation-derivations.js';
import type {EquationGroupId} from '../src/apps/marathon/course/equation-plots.js';

// Keep page-level work independently schedulable without losing the 37-equation inventory.
const equationPages=[
 ['/guide.html',12],['/tutorial-03.html',4],['/tutorial-04.html',7],
 ['/tutorial-05.html',2],['/tutorial-07.html',5],['/equilibrium.html',5],['/how-it-works.html',2],
] as const;
expect(equationPages.reduce((sum,[,count])=>sum+count,0)).toBe(37);
for(const [url,expectedCount] of equationPages)test(`every displayed equation opens its working plot and derivation on ${url}`,async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 let opened=0;
  await page.goto(url);
  const triggers=page.locator('[data-equation-plot]');
  await expect(triggers).toHaveCount(expectedCount);
  for(let i=0;i<await triggers.count();i++){
   const trigger=triggers.nth(i),closed=trigger.locator('xpath=ancestor::details[not(@open)]/summary');
   if(await closed.count())await closed.click();
   await trigger.click();opened++;
   const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
   const select=dialog.getByRole('combobox'),options=await select.locator('option').evaluateAll(items=>items.map(item=>(item as HTMLOptionElement).value));
   for(const option of options){
    if(options.length>1)await select.selectOption(option);
    await expect(dialog.locator('.equation-line-0')).toHaveAttribute('d',/^M/);
    const slider=dialog.getByRole('slider').first();await slider.press('Home');
    const first=await dialog.locator('[data-equation-reading]').innerText();await slider.press('End');
    await expect(dialog.locator('[data-equation-reading]')).not.toHaveText(first);
    expect(await dialog.locator('[data-equation-chart]').innerHTML()).not.toMatch(/NaN|Infinity/);
   }
   const group=await trigger.getAttribute('data-equation-plot') as EquationGroupId;
   await dialog.getByRole('tab',{name:'Derivation',exact:true}).click();
   const derivation=dialog.getByRole('tabpanel',{name:'Derivation',exact:true});
   await expect(derivation.getByRole('heading',{level:3})).toHaveText(equationDerivations[group].title);
   await expect(derivation.locator('li math')).toHaveCount(equationDerivations[group].steps.length);
   await expect(derivation.locator('.equation-assumptions')).toHaveText(equationDerivations[group].assumptions);
   expect(await derivation.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
   expect((await new AxeBuilder({page}).include('.equation-dialog').withRules(['aria-required-attr','aria-required-children','aria-required-parent','aria-valid-attr-value','scrollable-region-focusable']).analyze()).violations).toEqual([]);
   await dialog.getByRole('button',{name:'Close equation'}).click();await expect(dialog).not.toBeVisible();await expect(trigger).toBeFocused();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect((await new AxeBuilder({page}).include('.equation').withRules(['label-content-name-mismatch']).analyze()).violations).toEqual([]);
 expect(opened).toBe(expectedCount);expect(errors).toEqual([]);
});

test('composition precision, density sliders and keyboard derivation navigation retain their state',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/guide.html#composition');await page.locator('[data-equation-plot="composition"]').click();
 await expect(page.locator('[name="feed"]')).toHaveValue('0.0759');
 await expect(page.locator('[data-equation-controls] label').last().locator('output')).toHaveText('0.0759');
 await expect(page.locator('.equation-line-1')).toHaveCount(0);
 await page.getByRole('button',{name:'Close equation'}).click();
 await page.locator('[data-equation-plot="density"]').click();
 const dialog=page.getByRole('dialog'),path=dialog.locator('.equation-line-0'),initial=await path.getAttribute('d');
 await dialog.getByRole('slider',{name:'Temperature (K)',exact:true}).press('End');await expect(path).not.toHaveAttribute('d',initial!);
 const rect=await dialog.boundingBox();expect(rect!.x).toBeGreaterThanOrEqual(0);expect(rect!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
 await info.attach('equation-plot',{body:await dialog.screenshot(),contentType:'image/png'});
 await dialog.getByRole('tab',{name:'Plot',exact:true}).focus();await page.keyboard.press('ArrowRight');
 await expect(dialog.getByRole('tab',{name:'Derivation',exact:true})).toBeFocused();
 await expect(dialog.getByRole('tabpanel',{name:'Derivation',exact:true})).toBeVisible();
 await info.attach('equation-derivation',{body:await dialog.screenshot(),contentType:'image/png'});
 await page.keyboard.press('ArrowLeft');
 await expect(dialog.getByRole('tabpanel',{name:'Plot',exact:true})).toBeVisible();
 await expect(dialog.getByRole('slider',{name:'Temperature (K)',exact:true})).toHaveValue('1500');
 await dialog.press('Escape');await expect(dialog).not.toBeVisible();
 expect(errors).toEqual([]);
});

test('collection and precision equations retain zero-input edge states',async({page})=>{
 for(const [url,id,control,reading] of [
  ['/tutorial-04.html','open-inventory','Feed rate (atoms/s)','Vessel inventory: undefined'],
  ['/tutorial-04.html','outlet-momentum','Drag frequency (s⁻¹)','Without outlet: undefined'],
  ['/tutorial-07.html','batch-precision',null,'undefined'],
 ] as const){
  await page.goto(url);
  await page.locator(`[data-equation-plot="${id}"]`).click();
  const dialog=page.getByRole('dialog');
  const slider=control?dialog.getByRole('slider',{name:control,exact:true}):dialog.getByRole('slider');
  await slider.press('Home');
  await expect(dialog.locator('[data-equation-reading]')).toContainText(reading);
  expect(await dialog.locator('[data-equation-chart]').innerHTML()).not.toMatch(/NaN|Infinity/);
  await dialog.getByRole('button',{name:'Close equation'}).click();
 }
});

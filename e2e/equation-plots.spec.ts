import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {equationDerivations} from '../src/equation-derivations.js';
import type {EquationGroupId} from '../src/equation-plots.js';

test('every displayed equation opens its working plot and derivation on the same page',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 let opened=0;
 for(const url of ['/guide.html','/tutorial-03.html','/tutorial-04.html','/tutorial-05.html','/equilibrium.html','/how-it-works.html']){
  await page.goto(url);
  const triggers=page.locator('[data-equation-plot]');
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
 }
 expect(opened).toBe(32);expect(errors).toEqual([]);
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
});

test('the density equation has linked radius and temperature plots',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/guide.html#composition');
 const figure=page.locator('[data-density-scan]'),temperature=figure.getByRole('slider',{name:'Equilibrium temperature (K)'});
 const radius=figure.getByRole('slider',{name:'Equilibrium radius (cm)'}),selected=figure.locator('[data-density-selected]');
 await expect(temperature).toBeEnabled();await expect(selected).toContainText('⁶Li 5.09× · ⁷Li 6.68×');
 const thermal=await figure.locator('[data-density-line="temperature-1"]').getAttribute('d');
 await temperature.press('End');
 await expect(figure.locator('[data-density-held="radius"]')).toHaveText('Temperature stays at 1500 K.');
 await expect(selected).toContainText('⁶Li 1.72× · ⁷Li 1.88×');
 await expect(figure.locator('[data-density-line="temperature-1"]')).toHaveAttribute('d',thermal!);
 await radius.press('Home');await expect(selected).toContainText('⁶Li 1.00× · ⁷Li 1.00×');
 await expect(figure.locator('[data-density-held="temperature"]')).toHaveText('Radius stays at 0.0 cm.');
 await radius.press('End');await temperature.press('Home');
 await expect(selected).toContainText('⁶Li 25.93× · ⁷Li 44.58×');
 for(const svg of await figure.locator('svg').all())await expect(svg).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await info.attach('density-radius-temperature',{body:await figure.screenshot(),contentType:'image/png'});
 expect(errors).toEqual([]);
});

test('the inward-force explanation shows motion, pressure and density in separate controllable steps',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/guide.html#composition');
 const figure=page.locator('[data-turning-example]'),slider=figure.getByRole('slider',{name:'Force explanation progress'});
 await expect(slider).toBeEnabled();await expect(figure).toHaveAttribute('data-motion','paused');
 await figure.getByRole('button',{name:'Play motion',exact:true}).click();
 const dot=figure.locator('[data-turning-dot]');
 await expect.poll(()=>dot.getAttribute('cx')).not.toBe('225');
 await figure.getByRole('button',{name:'Pause motion',exact:true}).click();
 const stopped=await dot.getAttribute('cx');await page.waitForTimeout(150);expect(await dot.getAttribute('cx')).toBe(stopped);
 await slider.press('End');await expect(figure).toHaveAttribute('data-motion','paused');
 await expect(figure.locator('[data-turning-free]')).toHaveAttribute('cy','65');
 await figure.getByRole('button',{name:'2 Pressure',exact:true}).click();
 await expect(slider).toHaveValue('0');await expect(figure.locator('[data-turning-panel="0"]')).toBeHidden();
 await expect(figure.locator('[data-turning-panel="1"] svg').last()).toBeVisible();
 await expect(figure.locator('[data-pressure-inner]')).toHaveAttribute('aria-label','Outward force from pressure on the inner face');
 await expect(figure.locator('[data-pressure-outer]')).toHaveAttribute('aria-label','Inward force from pressure on the outer face');
 await expect(figure.locator('[data-turning-note]')).toContainText('not an extra force');
 const net=figure.locator('[data-pressure-net]');
 await expect(net).toHaveAttribute('x1','170');await expect(net).toHaveAttribute('x2','140');
 expect(await net.evaluate(node=>getComputedStyle(node).strokeWidth)).toBe('3px');
 await info.attach('inward-pressure-balance',{body:await figure.screenshot(),contentType:'image/png'});
 await figure.getByRole('button',{name:'3 Density',exact:true}).click();await slider.press('End');
 await expect(figure.locator('[data-turning-ratios]')).toContainText('⁶Li 5.09× · ⁷Li 6.68×');
 await expect(figure.locator('[data-turning-panel="1"]')).toBeHidden();
 await figure.getByRole('button',{name:'Replay',exact:true}).click();await expect(figure).toHaveAttribute('data-motion','running');
 await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThan(0);
 await slider.press('Home');await expect(figure).toHaveAttribute('data-motion','paused');
 await expect(figure.locator('[data-turning-ratios]')).toContainText('⁶Li 1.00× · ⁷Li 1.00×');
 expect(errors).toEqual([]);
});

import {test,expect,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import type {AcceptedFuelSnapshot} from '../src/fuel-comparison-ui.ts';

async function exported(page:Page){
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 const pending=page.waitForEvent('download');await page.locator('#fuel-export').click();
 const download=await pending,path=await download.path();if(!path)throw new Error('Missing accepted-run download.');
 const bytes=await readFile(path),data=download.suggestedFilename().endsWith('.gz')?gunzipSync(bytes):bytes;
 return JSON.parse(data.toString()) as Pick<AcceptedFuelSnapshot,'result'>;
}

test('centrifuge controls recalculate the accepted export and plots follow physical time',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html');await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
 const before=await exported(page);
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 const field=page.locator('#fuel-magneticT'),maximum=Number(await field.getAttribute('max'));
 await field.press('End');await expect(field).toHaveValue(String(maximum));
 const after=await exported(page);expect(after.result.config.magneticT).toBe(maximum);
 expect(after.result.mechanics.torque).toBeCloseTo(maximum/before.result.config.magneticT*before.result.mechanics.torque,12);
 if(await page.locator('#fuel-motion-play').getAttribute('aria-pressed')==='true')await page.locator('#fuel-motion-play').click();
 await page.locator('#fuel-plot').selectOption('momentum');await page.locator('#fuel-motion-time').press('Home');
 const start=await page.locator('#fuel-plots').innerHTML();await page.locator('#fuel-motion-time').press('End');
 await expect.poll(()=>page.locator('#fuel-plots').innerHTML()).not.toBe(start);
 await expect(page.locator('#fuel-plots svg').first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
 await info.attach('centrifuge-controls-and-plots',{body:await page.screenshot(),contentType:'image/png'});
});

test('gas cutaway and assembly inspection change presentation without changing the accepted physics',async({page},info)=>{
 await page.goto('/marathon.html');await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
 const before=await exported(page);
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.locator('#fuel-view-representation').selectOption('both');await page.locator('#fuel-view-layer').selectOption('density');
 await page.getByRole('spinbutton',{name:'Axial position / length numeric value'}).fill('0.25');
 await expect(page.locator('#fuel-view-slice')).toHaveValue('0.25');
 await page.locator('#fuel-view details').getByText('Assembly',{exact:true}).click();
 await page.getByRole('button',{name:'Cutaway',exact:true}).click();
 await expect(page.locator('#fuel-view .fuel-probe')).not.toContainText('NaN');
 await page.locator('#fuel-component').selectOption('coils');
 const canvas=page.locator('#fuel-render canvas');await expect(canvas).toHaveAttribute('data-assembly-state','exploded');
 await expect(canvas).toHaveAttribute('data-assembly-component','coils');
 await page.locator('#fuel-view').getByRole('button',{name:'Assemble',exact:true}).click();
 await expect(canvas).toHaveAttribute('data-assembly-state','assembled');
 const after=await exported(page);expect(after.result.config).toEqual(before.result.config);
 await info.attach('cutaway-and-assembly',{body:await page.screenshot(),contentType:'image/png'});
});

test('physical gas modes keep scene and plot state synchronized and playback restarts completed runs',async({page})=>{
 await page.goto('/marathon.html');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 const scene=page.locator('#fuel-scene-state'),plot=page.locator('#fuel-plot-state');
 for(const mode of ['transport','spin']){
  await page.getByRole('tab',{name:'View',exact:true}).click();await page.locator('#fuel-motion-mode').selectOption(mode);
  await page.getByRole('tab',{name:'Plots',exact:true}).click();await page.locator('#fuel-plot').selectOption('momentum');
  await page.locator('#fuel-motion-time').press('End');
  await expect(scene).toHaveAttribute('data-model','Coupled run');await expect(plot).toHaveAttribute('data-model','Coupled run');
  await expect.poll(()=>scene.getAttribute('data-time-s')).toBe(await plot.getAttribute('data-time-s'));
  const end=Number(await page.locator('#fuel-motion-time').inputValue());expect(end).toBeGreaterThan(0);
  await page.locator('#fuel-motion-play').click();await expect(page.locator('#fuel-motion-play')).toHaveAttribute('aria-pressed','true');
  await expect.poll(async()=>Number(await page.locator('#fuel-motion-time').inputValue()),{timeout:30_000}).toBeGreaterThan(end/100);
  expect(Number(await page.locator('#fuel-motion-time').inputValue())).toBeLessThan(end);await page.locator('#fuel-motion-play').click();
 }
 await page.getByRole('tab',{name:'View',exact:true}).click();await page.locator('#fuel-motion-mode').selectOption('equilibrium');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();await page.locator('#fuel-plot').selectOption('composition');
 await expect(scene).toHaveAttribute('data-model','Equilibrium reference');await expect(plot).toHaveAttribute('data-model','Equilibrium reference');
 await page.getByRole('tab',{name:'View',exact:true}).click();await page.locator('#fuel-motion-mode').selectOption('flow');await expect(scene).toHaveAttribute('data-model','Flow reference');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();await page.locator('#fuel-plot').selectOption('field');await expect(plot).toHaveAttribute('data-model','Separate reference calculation');
 await expect(plot).not.toHaveAttribute('data-time-s');
});

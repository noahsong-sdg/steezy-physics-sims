import {test,expect,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import type {AcceptedFuelSnapshot} from '../src/apps/marathon/centrifuge/fuel-comparison-ui.ts';

async function exported(page:Page){
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 const pending=page.waitForEvent('download');await page.locator('#fuel-export').click();
 const download=await pending,path=await download.path();if(!path)throw new Error('Missing accepted-run download.');
 const bytes=await readFile(path),data=download.suggestedFilename().endsWith('.gz')?gunzipSync(bytes):bytes;
 return JSON.parse(data.toString()) as Pick<AcceptedFuelSnapshot,'result'>;
}

test('centrifuge: accepted controls, timeline, plots, hardware and keyboard navigation',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
 await page.goto('/marathon.html');
 await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
 await expect(page.locator('#fuel-render .fuel-status')).not.toContainText('unavailable');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 const before=await exported(page);

 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 const changedAt=Date.now();
 const field=page.locator('#fuel-magneticT'),maximum=Number(await field.getAttribute('max'));
 await field.press('End');
 await expect(field).toHaveValue(String(maximum));
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});

 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 const after=await exported(page);
 const controlLatencyMS=Date.now()-changedAt;
 expect(after.result.config.magneticT).toBe(maximum);
 expect(after.result.mechanics.torque).toBeCloseTo(maximum/before.result.config.magneticT*before.result.mechanics.torque,12);
 if(await page.locator('#fuel-motion-play').getAttribute('aria-pressed')==='true')await page.locator('#fuel-motion-play').click();
 await page.locator('#fuel-plot').selectOption('momentum');
 await page.locator('#fuel-motion-time').press('Home');
 const start=await page.locator('#fuel-plots').innerHTML();
 await page.locator('#fuel-motion-time').press('End');
 await expect.poll(()=>page.locator('#fuel-plots').innerHTML()).not.toBe(start);
 await expect(page.locator('#fuel-plots svg').first()).toBeVisible();

 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.locator('#fuel-component').selectOption('coils');
 await expect(page.locator('#fuel-inspect')).toContainText('Materials & model');
 await page.getByRole('button',{name:'Show component',exact:true}).click();

 await expect(page.getByRole('tab',{name:'View',exact:true})).toHaveAttribute('aria-selected','true');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 await info.attach('centrifuge',{body:await page.screenshot(),contentType:'image/png'});
 const assets=await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('/models/')).map(e=>{const r=e as PerformanceResourceTiming;return {url:r.name,durationMS:r.duration,bytes:r.decodedBodySize};}));
 expect(assets.some(r=>r.bytes>0&&r.bytes<=1_200_000)).toBe(true);
 await info.attach('performance',{body:JSON.stringify({backend:'Chromium software ANGLE/SwiftShader',controlLatencyMS,assets}),contentType:'application/json'});
 expect(errors).toEqual([]);
});

test('gas cutaway: live density, radial probe and slow-rotation samples',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html');
 await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
 if(await page.locator('#fuel-motion-play').getAttribute('aria-pressed')==='true')await page.locator('#fuel-motion-play').click();
 await page.locator('#fuel-motion-time').press('End');
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.locator('#fuel-view details').getByText('Assembly',{exact:true}).click();
 await page.getByRole('button',{name:'Side',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Read the scene',exact:true})).toBeVisible();
 for(const name of ['Highlight','Field'])await expect(page.getByRole('combobox',{name,exact:true})).toHaveCount(0);
 await expect(page.getByRole('checkbox',{name:'Discharge circuit',exact:true})).toHaveCount(0);
 await expect(page.getByRole('slider',{name:'Exploded view',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Cutaway',exact:true})).toHaveCount(0);

 await info.attach('gas-density-cutaway',{body:await page.screenshot(),contentType:'image/png'});
 await page.getByRole('tab',{name:'View',exact:true}).click();

 await page.getByText('Motion timing',{exact:true}).click();
 await expect(page.locator('#fuel-mode-reading')).toBeVisible();
 await info.attach('gas-density-samples',{body:await page.screenshot(),contentType:'image/png'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('component selection separates the assembly and Assemble restores the live scene',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html');
 const canvas=page.locator('#fuel-render canvas');await expect(canvas).toBeVisible({timeout:30_000});
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.locator('#fuel-component').selectOption('coils');
 await expect(canvas).toHaveAttribute('data-assembly-state','exploded');
 await expect(canvas).toHaveAttribute('data-assembly-component','coils');
 await expect(page.locator('#fuel-view .assembly-view')).toContainText('display only');
 await page.locator('#fuel-component').selectOption('electrodes');
 await expect(canvas).toHaveAttribute('data-assembly-component','electrodes');

 const assembleButton=page.locator('#fuel-view').getByRole('button',{name:'Assemble',exact:true});
 await expect(assembleButton).toBeVisible();
 await info.attach('exploded-assembly',{body:await page.screenshot(),contentType:'image/png'});
 await assembleButton.click();
 await expect(canvas).toHaveAttribute('data-assembly-state','assembled');
 await expect(page.locator('#fuel-view .assembly-view')).toBeHidden();
 await expect(page.locator('#fuel-currentA')).toHaveValue('0.03');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('the Learn tab and inspector resize keep the coupled scene in one workspace',async({page},info)=>{
 await page.goto('/marathon.html');
 await expect(page.getByRole('button',{name:'Play',exact:true})).toBeVisible({timeout:30_000});
 await expect(page.getByRole('combobox',{name:'Gas view',exact:true})).toHaveCount(0);
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(page.frameLocator('iframe[title="Docs and tutorials"]').getByRole('heading',{name:'Tutorial 2 · Rotation and separation',exact:true})).toBeVisible();
 const separator=page.getByRole('separator',{name:'Inspector width',exact:true});
 if(info.project.name==='desktop'){
  await expect(separator).toBeVisible();await separator.focus();
  const initial=Number(await separator.getAttribute('aria-valuenow'));
  await separator.press('ArrowLeft');await expect(separator).toHaveAttribute('aria-valuenow',String(initial+20));
  await separator.press('Home');await expect(separator).toHaveAttribute('aria-valuenow','280');
  const bounds=await separator.boundingBox();if(!bounds)throw new Error('Missing inspector separator');
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+30);await page.mouse.down();await page.mouse.move(bounds.x-100,bounds.y+30);await page.mouse.up();
  expect(Number(await separator.getAttribute('aria-valuenow'))).toBeGreaterThan(350);
 }else await expect(separator).toBeHidden();
 await expect.poll(()=>page.locator('#fuel-render .apparatus-frame').first().evaluate(frame=>{const footer=document.querySelector('.fuel-motion')!.getBoundingClientRect();return frame.getBoundingClientRect().bottom<=footer.top+1;})).toBe(true);
 await page.locator('#fuel-motion-time').press('End');
 const timeline=page.getByRole('slider',{name:'Physical time',exact:true}),stamp=page.locator('#fuel-motion-time-label');
 await expect.poll(async()=>{const slider=await timeline.boundingBox(),time=await stamp.boundingBox();return !!slider&&!!time&&Math.abs(slider.y+slider.height/2-time.y-time.height/2)<2;}).toBe(true);
 const footerHeight=await page.locator('.fuel-motion').evaluate(node=>node.getBoundingClientRect().height);
 await timeline.press('Home');
 await expect.poll(()=>page.locator('.fuel-motion').evaluate(node=>node.getBoundingClientRect().height)).toBe(footerHeight);
 await page.getByRole('tab',{name:'View',exact:true}).click();
 const scaleNote=await page.locator('#fuel-view .apparatus-scale-note').boundingBox(),inspector=await page.locator('#marathon-inspector').boundingBox();
 expect(scaleNote).not.toBeNull();expect(inspector).not.toBeNull();
 expect(scaleNote!.x).toBeGreaterThanOrEqual(inspector!.x);expect(scaleNote!.y).toBeGreaterThanOrEqual(inspector!.y);
 await expect(page.getByRole('combobox',{name:'Gas display',exact:true})).toHaveCount(0);
 await expect(page.getByRole('slider',{name:'Probe radius / vessel radius',exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await info.attach('coupled-workspace',{body:await page.screenshot(),contentType:'image/png'});
});

test('Play restarts completed coupled runs and advances their physical time',async({page})=>{
 await page.goto('/marathon.html');await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
 {
  await page.getByRole('tab',{name:'View',exact:true}).click();
  await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
  await expect(page.getByRole('button',{name:'Play',exact:true})).toBeVisible({timeout:30_000});
  await page.locator('#fuel-motion-time').press('End');
  const end=Number(await page.locator('#fuel-motion-time').inputValue());expect(end).toBeGreaterThan(0);
  await page.locator('#fuel-motion-play').click();
  await expect(page.locator('#fuel-motion-play')).toHaveAttribute('aria-pressed','true');
  await expect.poll(async()=>Number(await page.locator('#fuel-motion-time').inputValue()),{timeout:30_000}).toBeGreaterThan(end/100);
  expect(Number(await page.locator('#fuel-motion-time').inputValue())).toBeLessThan(end);
  await page.locator('#fuel-motion-play').click();
 }
});

test('Inspect: liner reference changes its response without changing gas temperature',async({page},info)=>{
 await page.goto('/marathon.html');
 await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
 const thermal=page.locator('details').filter({has:page.locator('#fuel-thermal-enabled')});
 await thermal.locator(':scope > summary').click();
 await page.locator('#fuel-thermal-enabled').uncheck();
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.locator('#fuel-component').selectOption('liner');
 await expect(page.locator('#fuel-inspect [data-effect]')).toContainText('Thermal evolution is off');
 await expect(page.locator('#fuel-inspect input')).toHaveCount(0);
 await page.locator('#fuel-inspect [data-control="linerK"]').click();
 await expect(page.getByRole('tabpanel',{name:'Controls',exact:true})).toBeVisible();
 await expect(page.locator('#fuel-linerK')).toBeFocused();
 await page.getByRole('button',{name:'Set the exact value of Initial / reference liner temperature',exact:true}).click();
 await page.getByRole('spinbutton',{name:'Initial / reference liner temperature (K)',exact:true}).fill('1200');
 await page.getByRole('button',{name:'Apply Initial / reference liner temperature',exact:true}).click();
 await expect(page.locator('#fuel-inspect [data-show-response]')).toBeEnabled({timeout:30_000});

 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.getByRole('button',{name:'Show heating',exact:true}).click();
 await expect(page.locator('#fuel-plot')).toHaveValue('heat');
 await expect(page.locator('#fuel-plots svg').first()).toBeVisible();
 expect(await page.locator('#fuel-plots').innerHTML()).not.toMatch(/NaN|Infinity/);
 const liner=await exported(page);expect(liner.result.transport?.operation?.thermal.enabled).toBe(false);expect(liner.result.config.linerK).toBe(1200);expect(liner.result.config.gasK).toBe(500);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 await info.attach('component-response',{body:await page.screenshot(),contentType:'image/png'});
});

for(const currentA of [0,.03])test(`precise current control exports ${currentA} A without changing the run duration`,async({page})=>{
 await page.goto('/marathon.html');
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 const duration=await page.locator('#fuel-durationS').inputValue();
 await page.getByRole('button',{name:'Set the exact value of Radial discharge current',exact:true}).click();
 const current=page.getByRole('spinbutton',{name:'Radial discharge current (A)',exact:true});
 await current.fill(String(currentA));
 await page.getByRole('button',{name:'Apply Radial discharge current',exact:true}).click();
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 const run=await exported(page);expect(run.result.config.currentA).toBe(currentA);
 const speed=run.result.transport!.snapshots.at(-1)!.neutralRadS;
 if(currentA===0)expect(speed).toBe(0);else expect(speed).toBeGreaterThan(0);
 expect(run.result.config.durationS).toBe(Number(duration));
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await expect(page.locator('.fuel-drive-legend').getByText('Discharge current',{exact:true}).locator('+ dd')).toHaveText(currentA===0?'0.00 A':'0.0300 A');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

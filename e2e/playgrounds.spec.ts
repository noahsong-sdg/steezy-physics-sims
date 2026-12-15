import {test,expect,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import type {AcceptedFuelSnapshot} from '../src/studies/marathon/centrifuge/fuel-comparison-ui.ts';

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

// Precise entry is browser-owned: native range coercion, focus and keyboard events
// are part of the contract, so these cases run against the actual DOM.
import {loadBrowserModules} from './browser-modules.js';
async function preciseFixture(page:Page,attributes='min="0" max="1" step="0.1" value="0.4"'){
 await loadBrowserModules(page,{controls:'src/platform/controls/precise-controls.ts'},`<section aria-label="Parameter group"><div class="control"><label for="parameter"><span>Parameter</span><output>0.4 m</output></label><input id="parameter" type="range" aria-label="Parameter" data-unit="m" ${attributes}></div></section><section aria-label="Other group"></section>`);
 await page.evaluate(()=>{
  const range=document.querySelector('input')!,changes:number[]=[];
  range.addEventListener('input',()=>changes.push(range.valueAsNumber));
  let escaped=0;document.querySelector('section')!.addEventListener('keydown',event=>{if((event as KeyboardEvent).key==='Escape')escaped++;});
  (globalThis as any).precise={api:AtomBrowserFixture.modules.controls.setupPreciseControls(document),changes,get escaped(){return escaped;}};
 });
 return {range:page.getByRole('slider',{name:'Parameter',exact:true}),open:page.getByRole('button',{name:'Set the exact value of Parameter',exact:true}),entry:page.getByRole('spinbutton',{name:'Parameter (m)',exact:true}),apply:page.getByRole('button',{name:'Apply Parameter',exact:true}),reset:page.getByRole('button',{name:'Reset Parameter',exact:true})};
}
const preciseState=(page:Page)=>page.evaluate(()=>({value:document.querySelector('input')!.valueAsNumber,step:document.querySelector('input')!.step,changes:[...(globalThis as any).precise.changes],escaped:(globalThis as any).precise.escaped}));

test('exact entry preserves off-step values and native pointer/keyboard step ownership',async({page})=>{
 const f=await preciseFixture(page);await f.open.click();await f.entry.fill('0.456789');await f.entry.press('Enter');
 expect(await preciseState(page)).toMatchObject({value:.456789,step:'any',changes:[.456789]});await expect(f.open).toBeFocused();
 await f.open.click();await f.entry.fill('.2');await f.entry.press('Escape');await expect(f.entry).toHaveCount(0);expect((await preciseState(page)).value).toBe(.456789);
 await f.range.press('ArrowRight');expect((await preciseState(page)).value).toBeCloseTo(.6,14);expect((await preciseState(page)).step).toBe('0.1');
 await f.open.click();await f.entry.fill('.456789');await f.apply.click();await f.range.dispatchEvent('pointerdown');expect((await preciseState(page)).step).toBe('0.1');
});

test('exact entry rejects invalid values without clipping or dispatching model changes',async({page})=>{
 const f=await preciseFixture(page);await f.open.click();
 for(const value of ['-1','2','']){await f.entry.fill(value);await f.apply.click();await expect(f.entry).toHaveAttribute('aria-invalid','true');expect(await preciseState(page)).toMatchObject({value:.4,changes:[]});}
 // Native number inputs sanitize nonnumeric strings to the same empty draft.
 await f.entry.evaluate((node:HTMLInputElement)=>{node.value='NaN';});await f.apply.click();expect((await preciseState(page)).changes).toEqual([]);
 await f.entry.fill('.5');await f.entry.press('Enter');expect((await preciseState(page)).value).toBe(.5);await expect(f.entry).toHaveCount(0);
});

test('integer exact entry, bounded reset and Escape retain their owning window',async({page})=>{
 const f=await preciseFixture(page,'min="1" max="10" step="1" value="4" data-integer="true"');
 await f.open.focus();await f.open.press('Enter');await f.entry.fill('4.1');await f.apply.click();expect((await preciseState(page)).value).toBe(4);
 await f.entry.fill('7');await f.apply.click();expect((await preciseState(page)).value).toBe(7);
 await page.evaluate(()=>(globalThis as any).precise.api.reset(document.querySelector('section[aria-label="Other group"]')));expect((await preciseState(page)).value).toBe(7);
 await page.evaluate(()=>(globalThis as any).precise.api.reset(document.querySelector('section')));expect((await preciseState(page)).value).toBe(4);
 await f.open.click();await f.entry.fill('6');await f.reset.click();await expect(f.entry).toHaveValue('4');expect((await preciseState(page)).value).toBe(4);
 await f.entry.press('Escape');expect((await preciseState(page)).escaped).toBe(0);await f.open.press('Escape');expect((await preciseState(page)).escaped).toBe(1);
});

test('exact entry checks dynamic integer bounds both at opening and commit',async({page})=>{
 const f=await preciseFixture(page,'min="1" max="5" step="1" value="4" data-integer="true"');
 await f.range.evaluate((node:HTMLInputElement)=>{node.max='12';});await f.open.click();await expect(f.entry).toHaveAttribute('max','12');await f.entry.fill('8');await f.apply.click();expect((await preciseState(page)).value).toBe(8);
 await f.open.click();await f.entry.fill('8');await f.range.evaluate((node:HTMLInputElement)=>{node.max='2';});await f.apply.click();await expect(f.entry).toHaveAttribute('aria-invalid','true');expect((await preciseState(page)).changes).toEqual([8]);
 await f.entry.fill('8');await f.range.evaluate((node:HTMLInputElement)=>{node.max='12';});await f.apply.click();expect((await preciseState(page)).changes).toEqual([8,8]);
});

test('keyboard exact controls follow changed bounds and the current step origin',async({page})=>{
 const f=await preciseFixture(page,'min="1" max="5" step="2" value="3"');
 await f.range.evaluate((node:HTMLInputElement)=>{node.min='2';node.max='12';});
 await f.range.press('End');await f.range.press('Home');await f.range.press('ArrowRight');await f.range.evaluate((node:HTMLInputElement)=>{node.max='6';});await f.range.press('PageUp');
 expect(await preciseState(page)).toMatchObject({value:6,changes:[12,2,4,6]});
});

test('physical logarithmic entry maps declared units and rechecks changed physical bounds',async({page})=>{
 const f=await preciseFixture(page,'min="-8" max="-4" step="0.05" value="-6" data-range-scale="log10"');
 await f.open.click();await expect(f.entry).toHaveValue('0.000001');await f.entry.fill('2.345678e-6');await f.apply.click();expect(10**(await preciseState(page)).value).toBeCloseTo(2.345678e-6,18);
 await f.open.click();for(const value of ['0','0.001']){await f.entry.fill(value);await f.apply.click();await expect(f.entry).toHaveAttribute('aria-invalid','true');}expect((await preciseState(page)).changes).toHaveLength(1);
 await f.entry.press('Escape');await f.range.evaluate((node:HTMLInputElement)=>{node.max='-2';});await f.open.click();await expect(f.entry).toHaveAttribute('max','0.01');await f.entry.fill('0.001');await f.range.evaluate((node:HTMLInputElement)=>{node.max='-5';});await f.apply.click();expect((await preciseState(page)).changes).toHaveLength(1);
 await f.range.evaluate((node:HTMLInputElement)=>{node.min='-9';});await f.entry.fill('1e-9');await f.apply.click();expect((await preciseState(page)).value).toBe(-9);
});

test('a disabled range cannot commit or reset an already open numeric draft',async({page})=>{
 const f=await preciseFixture(page);await f.open.click();await f.entry.fill('.8');await f.apply.click();await f.open.click();await f.entry.fill('.9');await f.range.evaluate((node:HTMLInputElement)=>{node.disabled=true;});
 await f.entry.press('Enter');await f.apply.click();await f.reset.click();await f.range.dispatchEvent('keydown',{key:'Home'});expect(await preciseState(page)).toMatchObject({value:.8,changes:[.8]});
 await page.evaluate(()=>(globalThis as any).precise.api.reset());expect(await preciseState(page)).toMatchObject({value:.4,changes:[.8,.4]});await expect(f.entry).toHaveValue('0.4');
 await f.entry.press('Escape');await f.open.click();await expect(f.entry).toHaveCount(0);
});

async function plotFixture(page:Page,kind='response',width=300){
 await loadBrowserModules(page,{plots:'e2e/browser-fixtures/plot-contracts.ts'});
 await page.evaluate(({kind,width})=>AtomBrowserFixture.modules.plots.mount(kind,width),{kind,width});
 await expect.poll(()=>page.evaluate(()=>AtomBrowserFixture.modules.plots.state().width)).toBe(width);
 return page.getByRole('img').first();
}
const plotState=(page:Page)=>page.evaluate(()=>AtomBrowserFixture.modules.plots.state());

test('plot inspection distinguishes hover from committed time and survives data refresh',async({page})=>{
 const chart=await plotFixture(page);const box=(await chart.boundingBox())!;
 await page.mouse.move(box.x+280,box.y+100);expect((await plotState(page)).selected).toEqual([]);expect((await plotState(page)).readout).toBe('Response: 1, 1');
 await page.mouse.click(box.x+280,box.y+100);await chart.press('Home');expect((await plotState(page)).selected).toEqual([1,0]);
 await page.evaluate(()=>AtomBrowserFixture.modules.plots.cursor(.5));expect(await plotState(page)).toMatchObject({sameChart:true,focused:true,readout:'Response: 0.5, 0.5'});
 await page.evaluate(()=>AtomBrowserFixture.modules.plots.refresh());await chart.press('Home');await chart.press('ArrowRight');
 expect(await plotState(page)).toMatchObject({sameChart:true,focused:true,observed:1,disconnected:0,selected:[1,0,0,2.5],readout:'Response: 0.25, 4'});
 await page.evaluate(()=>AtomBrowserFixture.modules.plots.refresh(false,true));await chart.press('End');await expect(chart).toBeFocused();expect((await plotState(page)).readout).toBe('Response: 1, 2');
 await chart.press('Home');expect((await plotState(page)).readout).toBe('Response: 0, 0');
 await page.evaluate(()=>AtomBrowserFixture.modules.plots.clear());expect((await plotState(page)).disconnected).toBe(1);
});

test('resizing actual plots retains selected values, finite coordinates and exact samples',async({page})=>{
 const chart=await plotFixture(page);await chart.press('End');await page.evaluate(()=>AtomBrowserFixture.modules.plots.cursor(.5));
 expect((await plotState(page)).paths[0]).toEqual([[75,250],[177.5,147.5],[280,45]]);
 for(const width of [500,0,300]){
  await page.evaluate(width=>AtomBrowserFixture.modules.plots.resize(width),width);
  if(width)await expect.poll(async()=>(await plotState(page)).width).toBe(width);
  expect(await plotState(page)).toMatchObject({sameChart:true,observed:1,disconnected:0,readout:'Response: 0.5, 0.5'});
 }
 await chart.press('Home');expect((await plotState(page)).readout).toBe('Response: 0, 0');
});

test('empty-cut purity stays undefined while spatial keyboard inspection follows orbit order',async({page})=>{
 let chart=await plotFixture(page,'purity');await chart.press('Home');expect((await plotState(page)).readout).toBe('Purity: 0, — · Recovery: 0, 0');await chart.press('End');expect((await plotState(page)).readout).toBe('Purity: 1, 0.3 · Recovery: 1, 1');
 chart=await plotFixture(page,'orbit',800);
 for(const [key,value]of [['Home','Orbit: 0, 1'],['ArrowRight','Orbit: 1, 0'],['ArrowRight','Orbit: 0, -1'],['End','Orbit: 0, 1'],['ArrowLeft','Orbit: -1, 0']]){await chart.press(key!);expect((await plotState(page)).readout).toBe(value);}
});

test('chronological plots rewind without exposing future samples and retain event jumps and gaps',async({page})=>{
 const chart=await plotFixture(page,'history');await chart.focus();expect((await plotState(page)).paths[0]).toHaveLength(1);
 await page.evaluate(()=>AtomBrowserFixture.modules.plots.cursor(.25));expect(await plotState(page)).toMatchObject({focused:true,sameChart:true,visibleUntil:'0.25',readout:'Response: 0.25, 0.25'});expect((await plotState(page)).paths[0]).toEqual([[75,250],[126.25,198.75]]);
 const box=(await chart.boundingBox())!;await page.mouse.move(box.x+280,box.y+100);expect((await plotState(page)).readout).toBe('Response: 0.25, 0.25');expect((await plotState(page)).selected).toEqual([]);
 await chart.press('End');expect((await plotState(page)).selected).toEqual([1]);expect((await plotState(page)).paths[0]).toHaveLength(3);
 await page.mouse.click(box.x+177.5,box.y+100);expect((await plotState(page)).visibleUntil).toBe('0.5');
 await page.evaluate(()=>{AtomBrowserFixture.modules.plots.cursor(0);AtomBrowserFixture.modules.plots.resize(450);});await expect.poll(async()=>(await plotState(page)).width).toBe(450);expect((await plotState(page)).paths[0]).toHaveLength(1);expect((await plotState(page)).curves[0].y).toEqual([0,.5,1]);
 await plotFixture(page,'event');expect((await plotState(page)).paths[0]).toHaveLength(3);await page.evaluate(()=>AtomBrowserFixture.modules.plots.cursor(.8));expect((await plotState(page)).paths[0]).toHaveLength(3);await page.evaluate(()=>AtomBrowserFixture.modules.plots.cursor(1));expect((await plotState(page)).moves).toEqual([2]);await page.evaluate(()=>AtomBrowserFixture.modules.plots.cursor(.4));expect((await plotState(page)).readout).toBe('Response: 0.4, 2');
});

test('actual SVG transforms preserve SI orbit geometry and right-continuous incidence markers',async({page})=>{
 await plotFixture(page,'gyro',800);const scales=await page.evaluate(()=>AtomBrowserFixture.modules.plots.gyroScales());
 for(const curve of scales){expect(curve.sx).toBeCloseTo(curve.sy,10);for(let i=0;i<curve.points.length;i++){expect((curve.points[i][0]-curve.points[0][0])/curve.sx).toBeCloseTo(curve.x[i]-curve.x[0],10);expect((curve.points[0][1]-curve.points[i][1])/curve.sy).toBeCloseTo(curve.y[i]-curve.y[0],10);}}
 await plotFixture(page,'gaps',800);const gaps=await plotState(page);expect(gaps.finite).toBe(true);expect(gaps.bands).toBe(2);expect(gaps.moves.at(-1)).toBe(2);
 const chart=await plotFixture(page,'jump',800);await chart.press('Home');const jump=await plotState(page);expect(jump.markerY).toBe(45);const expected=jump.curves[0].y[jump.curves[0].x.lastIndexOf(0)];expect(expected).toBeGreaterThan(0);expect(jump.readout).toBe(`A source: 0, ${expected}`);
});

test('dense histories bound display work while preserving exact samples, extremes, events and moving endpoints',async({page})=>{
 const chart=await plotFixture(page,'ledger',800);let state=await plotState(page);expect(state.paths).toHaveLength(6);expect(state.paths.every((path:number[][])=>path.length<4*675)).toBe(true);expect(state.curves.every((curve:any)=>curve.x.length===32000&&curve.y.length===32000)).toBe(true);
 await chart.press('End');expect((await plotState(page)).selected).toEqual([3]);await chart.press('Home');await chart.press('ArrowRight');expect((await plotState(page)).selected.at(-1)).toBe(state.curves[0].x[1]);
 await plotFixture(page,'dense',800);state=await plotState(page);expect(state.paths[0].length).toBeLessThan(8*675+10);expect(state.moves).toEqual([2]);expect(state.bands).toBe(2);
 const all=state.paths[0];for(const index of [5554,5555,5556,10001,10002])expect(all.some((point:number[])=>Math.abs(point[0]!-(75+675*index/20000))<1e-10)).toBe(true);expect(all.some((point:number[])=>point[1]===45)).toBe(true);expect(all.some((point:number[])=>point[1]===250)).toBe(true);
 const time=.333337;await page.evaluate(time=>AtomBrowserFixture.modules.plots.cursor(time),time);const last=(await plotState(page)).paths[0].at(-1);expect(last[0]).toBeCloseTo(75+675*time,10);expect(last[1]).toBeCloseTo(250-205*(time*time+2)/5,10);
 await page.evaluate(()=>AtomBrowserFixture.modules.plots.cursor(3001/20000));expect((await plotState(page)).paths[0].at(-1)[0]).toBeCloseTo(75+675*3001/20000,10);
 await page.evaluate(()=>AtomBrowserFixture.modules.plots.cursor(0));expect((await plotState(page)).paths[0]).toHaveLength(1);expect((await plotState(page)).curves[0].y[12000]).toBeNull();
});

test('real SVG letterboxing excludes gutters and spatial hover chooses the pointed orbit branch',async({page})=>{
 await page.setViewportSize({width:1600,height:1100});
 for(const [kind,width,height]of [['orbit',1200,800],['response',400,400]] as const){
  const chart=await plotFixture(page,kind,800);await chart.evaluate((node,{width,height})=>{node.style.width=`${width}px`;node.style.height=`${height}px`;},{width,height});
  const state=await plotState(page),box=(await chart.boundingBox())!,scale=Math.min(box.width/state.width,box.height/state.height),ox=(box.width-state.width*scale)/2,oy=(box.height-state.height*scale)/2;
  const point=state.paths[0][2];await page.mouse.move(box.x+ox+point[0]*scale,box.y+oy+point[1]*scale);
  expect((await plotState(page)).readout).toBe(kind==='orbit'?'Orbit: 0, -1':'Response: 1, 1');
  if(kind==='orbit'){
   const before=(await plotState(page)).readout;await page.mouse.move(box.x+10,box.y+height/2);expect((await plotState(page)).readout).toBe(before);
   const first=state.paths[0][0];await page.mouse.move(box.x+ox+first[0]*scale,box.y+oy+first[1]*scale);expect((await plotState(page)).readout).toBe('Orbit: 0, 1');
  }else{const first=state.paths[0][0];await page.mouse.move(box.x+ox+first[0]*scale,box.y+oy+100*scale);expect((await plotState(page)).readout).toBe('Response: 0, 0');}
 }
});

test('narrow spatial legends wrap while resizing keeps equal SI scale',async({page})=>{
 await plotFixture(page,'legends');expect((await plotState(page)).height).toBeGreaterThan(300);
 for(const width of [300,450]){
  await page.evaluate(width=>AtomBrowserFixture.modules.plots.resize(width),width);await expect.poll(async()=>(await plotState(page)).width).toBe(width);
  const points=(await plotState(page)).paths[0];expect(points[2][0]-points[0][0]).toBeCloseTo(-(points[2][1]-points[0][1]),10);
 }
});

import {openMaterialsChapter} from './antares-course.js';
import {test,expect} from '@playwright/test';

test('reactor component selection explains the heat path without scalar experiment controls',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares-reactor.html');
 const component=page.getByRole('combobox',{name:'Study a component',exact:true});
 await expect(component).toBeVisible();
 await page.getByText('Study a component',{exact:true}).click();
 await expect(component).toBeFocused();await expect(component).toHaveAttribute('aria-expanded','false');
 await component.click();await page.getByRole('option',{name:'Nitrogen power conversion',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Nitrogen power conversion',exact:true}).first()).toBeVisible();
 await expect(page.getByText('Heat balance: Q̇in = P + Q̇rejected. Every watt not converted to work must leave through cooling.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Keep this case',exact:true})).toHaveCount(0);
 await expect(page.getByRole('slider',{name:'Thermal conductivity',exact:true})).toHaveCount(0);
 const canvas=page.getByLabel('Illustrative 3D reactor. Drag to orbit. Use arrow keys to turn and plus or minus to zoom.',{exact:true});
 // Canvas dimensions must survive a hidden layout and subsequent restoration.
 const stage=page.locator('[aria-label="Interactive 3D model"]');
 await expect(canvas).toBeVisible();await stage.evaluate((node:HTMLElement)=>{node.hidden=true;});
 await page.waitForTimeout(200);await stage.evaluate((node:HTMLElement)=>{node.hidden=false;});
 await expect.poll(()=>canvas.evaluate((node:HTMLCanvasElement)=>node.width>0&&node.height>0)).toBe(true);
 await expect(canvas).toBeVisible();expect(errors).toEqual([]);
});

test('accelerator connects the charged and neutral schematic to calculated optics',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares-accelerator.html');
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByText('Prerequisite: electric and magnetic forces',{exact:true}).click();
 await expect(page.getByRole('img',{name:'Schematic: charged particles bend; neutral particles continue straight',exact:true})).toBeVisible();
 const envelope=page.locator('#beam-envelope');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 const before=await envelope.innerHTML(),summary=await page.locator('#beam-summary').textContent();
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.getByRole('spinbutton',{name:'Quadrupole gradient magnitude / T m⁻¹',exact:true}).fill('12');
 await expect(envelope).not.toHaveJSProperty('innerHTML',before);
 await expect(page.locator('#beam-summary')).not.toHaveText(summary!);
 await page.getByRole('tab',{name:'View',exact:true}).click();
 const segment=page.getByRole('combobox',{name:'Inspect a lattice segment',exact:true});
 await segment.focus();await segment.press('ArrowDown');await segment.press('Home');
 for(let i=0;i<3;i++)await segment.press('ArrowDown');
 await segment.press('Enter');
 await expect(page.getByRole('status',{name:'Selected lattice segment',exact:true})).toContainText('defocuses x');
 expect(errors).toEqual([]);
});

test('materials retain recorded conductivity plots after subject templates are removed',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares-materials.html#material-heat-flow');
 await expect(page.getByRole('combobox',{name:'Compare completed records',exact:true})).toBeEnabled({timeout:30000});
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.getByRole('img',{name:'Recorded spatial temperature profile',exact:true})).toBeVisible();
 await openMaterialsChapter(page,'Understand the coatings');
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.getByRole('button',{name:'Porous carbon buffer',exact:true}).click();
 await expect(page.getByLabel('Generic TRISO fuel particle. Drag to orbit. Use arrow keys to turn and plus or minus to zoom.',{exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});

test('old Antares lesson links open the corresponding subpage',async({page})=>{
 await page.goto('/antares.html#thermal-tradeoff');await expect(page.locator('.study-reading #thermal-tradeoff')).toBeVisible();await expect(page).toHaveURL(/antares-materials(?:\.html)?#thermal-tradeoff$/);
 await page.goto('/antares.html#accelerator-foundations');await expect(page.locator('#accelerator-foundations')).toBeVisible();await expect(page).toHaveURL(/antares-accelerator(?:\.html)?#accelerator-foundations$/);
});

test('graduate materials study connects theory, block analysis, and report requirements',async({page})=>{
 await page.goto('/antares-materials.html#graduate-transport-theory');
 await expect(page.getByRole('heading',{name:'Establish what this finite cell measures'})).toBeVisible();
 await page.locator('[data-antares-derivation="graduate-continuity"]').click();
 await expect(page.getByRole('dialog')).toContainText('Conservation is a balance law');
 await page.getByRole('button',{name:'Close derivation'}).click();
 await openMaterialsChapter(page,'Quantify the uncertainty');
 await page.getByText('Practice block arithmetic on a synthetic scalar series',{exact:true}).click();
 await page.locator('#graduate-block').selectOption('4');
 await expect(page.locator('#graduate-block-result')).toContainText('4 blocks; mean 2.0000');
 await page.locator('#graduate-series').fill('');
 await expect(page.locator('#graduate-block-result')).toContainText('Supply numeric observations');
 await expect(page.locator('#graduate-transport-study')).toContainText('independent reviewer');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});


test('the assembly fits the frame after a resize and the view controls change it',async({page},info)=>{
 test.skip(info.project.name!=='desktop');test.setTimeout(180_000);
 await page.goto('/antares-reactor.html');await page.getByRole('tab',{name:'View',exact:true}).click();await expect(page.locator('#graphics-status')).toContainText('Drag to orbit');
 const read=()=>page.locator('#label-leaders circle').evaluateAll(items=>items.flatMap(item=>[Number(item.getAttribute('cx')),Number(item.getAttribute('cy'))]));
 // Wait for resize observation and a projected frame before checking that damping has settled.
 const anchors=async()=>{await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));let current:number[]=[],steady=0;await expect.poll(async()=>{const next=await read();steady=next.length>0&&next.length===current.length&&next.every((value,index)=>Math.abs(value-current[index])<.5)?steady+1:0;current=next;return steady;},{intervals:[500],timeout:60_000}).toBeGreaterThanOrEqual(6);return current;};
 const difference=(a:number[],b:number[])=>a.length===b.length?Math.max(...a.map((value,index)=>Math.abs(value-b[index]))):Infinity;
 for(const width of [1440,900]){
  await page.setViewportSize({width,height:900});
  const fitted=await anchors();await page.locator('#home').click();expect(difference(await anchors(),fitted),'A resize must fit the same camera as Reset view').toBeLessThan(1);
 }
 await page.setViewportSize({width:1440,height:900});const start=await anchors();
 const frame=(await page.locator('#antares-scene').boundingBox())!;
 await page.mouse.move(frame.x+20,frame.y+frame.height-20);await page.mouse.down();await page.mouse.move(frame.x+90,frame.y+frame.height-40,{steps:5});await page.mouse.up();
 expect(difference(await anchors(),start)).toBeGreaterThan(2);
 await page.locator('#home').click();expect(difference(await anchors(),start)).toBeLessThan(1);
 await page.locator('#exploded').check();expect(difference(await anchors(),start)).toBeGreaterThan(2);
 await page.locator('#exploded').uncheck();expect(difference(await anchors(),start)).toBeLessThan(1);
 await page.locator('#cutaway').uncheck();await expect(page.locator('[data-label="pipes"]')).toHaveClass(/is-internal/);
});


test('material chapter and figure links reveal their evidence and keep selected uncertainty',async({page})=>{
 await page.goto('/antares-materials.html');
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(page.getByRole('group',{name:'Understand the coatings',exact:true})).toHaveJSProperty('open',true);
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.getByRole('status',{name:'Atomic temperature availability',exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByRole('link',{name:'Figure 2',exact:true}).first().click();
 await expect(page.locator('#material-heat-flow')).toHaveJSProperty('open',true);
 await expect(page.getByRole('tab',{name:'Plots',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByRole('img',{name:'Recorded spatial temperature profile',exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(page.getByRole('combobox',{name:'Compare completed records',exact:true})).toBeEnabled({timeout:30000});
 await openMaterialsChapter(page,'Quantify the uncertainty');
 await expect(page.getByRole('table',{name:'Selected-record matched-block estimates',exact:true})).toBeVisible();
 await expect(page.getByRole('region',{name:'Selected-record uncertainty',exact:true})).toContainText('Selected record:');
 const download=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download matched block estimates'}).click();
 expect((await download).suggestedFilename()).toBe('antares-matched-blocks.json');
 await openMaterialsChapter(page,'Derive and measure heat flow');
 await page.route('**/antares-sic-transport-l12-480ps.json',route=>route.fulfill({status:404,body:'missing'}));
 await page.getByRole('combobox',{name:'Compare completed records',exact:true}).click();
 await page.getByRole('option',{name:'Perfect crystal · 480 ps',exact:true}).click();
 await openMaterialsChapter(page,'Quantify the uncertainty');
 await expect(page.getByRole('region',{name:'Selected-record uncertainty',exact:true})).toHaveText('The selected record is unavailable. No block estimates are shown.');
 await expect(page.getByRole('table',{name:'Selected-record matched-block estimates',exact:true})).toHaveCount(0);
 await page.goto('/antares-materials.html#material-decision');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.getByRole('img',{name:'Calculated radial temperature through a heated kernel and four coatings',exact:true})).toBeVisible();
 const before=await page.getByRole('img',{name:'Calculated radial temperature through a heated kernel and four coatings',exact:true}).innerHTML();
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByRole('button',{name:'Rlayer = (1/ri − 1/ro)/(4πκ)'}).click();
 await expect(page.getByRole('dialog')).toContainText('spherical');
 await page.getByRole('button',{name:'Close derivation'}).click();
 await page.getByRole('spinbutton',{name:'Contact resistance at inner SiC surface / m² K W⁻¹',exact:true}).fill('0.000001');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.getByRole('img',{name:'Calculated radial temperature through a heated kernel and four coatings',exact:true})).not.toHaveJSProperty('innerHTML',before);
 if(test.info().project.name==='desktop'){
  await expect(page.getByLabel('Generic TRISO fuel particle. Drag to orbit. Use arrow keys to turn and plus or minus to zoom.',{exact:true})).toBeInViewport();
  await page.getByRole('tab',{name:'Plots',exact:true}).click();
  await expect(page.getByRole('img',{name:'Calculated radial temperature through a heated kernel and four coatings',exact:true})).toBeVisible();
 }
 await page.screenshot({path:`output/antares/material-chapters-${test.info().project.name}.png`,fullPage:false});
});

test('coupled cycle updates all states and clears invalid results',async({page})=>{
 await page.goto('/antares-reactor.html#reactor-cycle');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 const plot=page.getByRole('img',{name:'Calculated temperature at six nitrogen-cycle states',exact:true}),before=await plot.innerHTML();
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByRole('button',{name:'Ẇnet = ṁcp[(T₄ − T₅) − (T₂ − T₁)] = Q̇in − Q̇out',exact:false}).click();
 await expect(page.getByRole('dialog')).toContainText('compressor');
 await page.getByRole('button',{name:'Close derivation'}).click();
 await page.getByRole('spinbutton',{name:'Compressor pressure ratio',exact:true}).fill('4');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(plot).not.toHaveJSProperty('innerHTML',before);
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(page.getByRole('region',{name:'Nitrogen cycle calculation'})).toContainText('Balance residual');
 await page.getByRole('spinbutton',{name:'Compressor pressure ratio',exact:true}).fill('');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(plot).toBeEmpty();
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(page.getByRole('region',{name:'Nitrogen cycle calculation'}).getByRole('alert')).toHaveText('Supply every cycle input.');
});

test('Antares subjects share Marathon tabs, a full render stage, and keyboard inspector resizing',async({page})=>{
 for(const subject of ['reactor','materials','accelerator']){
  await page.goto(`/antares-${subject}.html`);
  // The workspace mounts after the renderer initializes; test controls once it exists.
  await page.getByRole('tab',{name:'Controls',exact:true}).waitFor();
  const inspector=page.getByRole('complementary',{name:'Machine inspector'}),apparatus=page.getByLabel('Apparatus view',{exact:true});
  const tabs=inspector.getByRole('tablist',{name:'Inspector'});
  await expect(tabs.getByRole('tab')).toHaveText(['Controls','Plots','View','Learn']);
  await expect(tabs.getByRole('tab',{name:'Controls',exact:true})).toHaveAttribute('aria-selected','true');
  const controls=inspector.getByRole('tabpanel',{name:'Controls',exact:true});
  await expect(controls).toBeVisible();
  await expect(controls.getByRole('navigation',{name:'Antares subjects'})).toBeVisible();
  await expect(inspector.getByRole('tabpanel',{name:'Learn',exact:true,includeHidden:true})).toBeHidden();
  await expect(inspector.getByRole('tabpanel',{name:'Plots',exact:true,includeHidden:true})).toBeHidden();
  const sceneBox=(await apparatus.boundingBox())!,panelBox=(await inspector.boundingBox())!;
  expect(sceneBox.width).toBeGreaterThan(panelBox.width);
  expect(sceneBox.x+sceneBox.width).toBeLessThanOrEqual(panelBox.x);
  expect(sceneBox.y).toBe(panelBox.y);expect(sceneBox.height).toBe(panelBox.height);
  const viewport=page.viewportSize()!;
  expect(sceneBox.x).toBe(0);expect(sceneBox.y+sceneBox.height).toBeCloseTo(viewport.height,0);
  const canvas=(await apparatus.locator('canvas').first().boundingBox())!;
  expect(canvas.x).toBe(sceneBox.x);expect(canvas.y).toBe(sceneBox.y);
  expect(canvas.width).toBeCloseTo(sceneBox.width,0);expect(canvas.height).toBeCloseTo(sceneBox.height,0);
  const divider=page.getByRole('separator',{name:'Inspector width'});
  await expect(divider).toHaveAttribute('aria-valuenow','380');
  await divider.focus();await divider.press('ArrowLeft');await expect(divider).toHaveAttribute('aria-valuenow','400');
  await divider.press('Home');await expect(divider).toHaveAttribute('aria-valuenow','280');
  const handle=(await divider.boundingBox())!;await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);await page.mouse.down();await page.mouse.move(page.viewportSize()!.width-360,handle.y+handle.height/2);await page.mouse.up();
  await expect(divider).toHaveAttribute('aria-valuenow','360');
  for(const name of ['Plots','View','Learn']){
   await tabs.getByRole('tab',{name,exact:true}).click();
   await expect(inspector.getByRole('tabpanel',{name,exact:true})).toBeVisible();
   await expect(controls).toBeHidden();
  }
  await expect(inspector.getByRole('tabpanel',{name:'Plots',exact:true,includeHidden:true})).toBeHidden();
  await tabs.getByRole('tab',{name:'Controls',exact:true}).click();
  await expect(controls.getByRole('navigation',{name:'Antares subjects'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  await page.screenshot({path:`output/antares/inspector-${subject}-${test.info().project.name}.png`});
 }
});

test('deep links reveal the owning inspector tab and tab changes retain live controls',async({page})=>{
 for(const [route,target,tab] of [
  ['reactor','component-lesson','Controls'],['reactor','worked-models','Learn'],
  ['materials','material-foundations','Controls'],['materials','transport-profile','Plots'],
  ['accelerator','beam-gradient','Controls'],['accelerator','beam-segment','View'],
 ] as const){
  await page.goto(`/antares-${route}.html#${target}`);
  await page.getByRole('tab',{name:tab,exact:true}).waitFor();
  await expect(page.getByRole('tab',{name:tab,exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.locator(`#${target}`)).toBeVisible();
 }
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.locator('#beam-gradient').fill('12');
 const envelope=await page.locator('#beam-envelope').innerHTML();
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.locator('#beam-envelope')).toBeVisible();
 expect(await page.locator('#beam-envelope').innerHTML()).toBe(envelope);
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await expect(page.locator('#beam-gradient')).toHaveValue('12');
 for(let repeat=0;repeat<2;repeat++){
  await page.getByRole('tab',{name:'Learn',exact:true}).click();
  await page.getByRole('link',{name:'Figure 2 shows the envelope',exact:true}).click();
  await expect(page.getByRole('tab',{name:'Plots',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#beam-envelope')).toBeVisible();
 }
 await page.goto('/antares-materials.html#study-figure-2');
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByRole('group',{name:'Understand the coatings',exact:true}).getByText('Understand the coatings',{exact:true}).click();
 await page.getByRole('link',{name:'Figure 2',exact:true}).first().click();
 await expect(page.getByRole('tab',{name:'Plots',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByRole('img',{name:'Recorded spatial temperature profile',exact:true})).toBeVisible();
});

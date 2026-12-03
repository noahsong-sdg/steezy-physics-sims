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
 await expect(page.getByRole('img',{name:'Schematic: charged particles bend; neutral particles continue straight',exact:true})).toBeVisible();
 const envelope=page.locator('#beam-envelope');
 const before=await envelope.innerHTML(),summary=await page.locator('#beam-summary').textContent();
 await page.getByRole('spinbutton',{name:'Quadrupole gradient magnitude / T m⁻¹',exact:true}).fill('12');
 await expect(envelope).not.toHaveJSProperty('innerHTML',before);
 await expect(page.locator('#beam-summary')).not.toHaveText(summary!);
 expect(errors).toEqual([]);
});

test('materials retain recorded conductivity plots after subject templates are removed',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares-materials.html');
 await expect(page.getByRole('combobox',{name:'Compare completed records',exact:true})).toBeEnabled({timeout:30000});
 await expect(page.getByRole('img',{name:'Recorded spatial temperature profile',exact:true})).toBeVisible();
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
 await page.locator('#graduate-block').selectOption('4');
 await expect(page.locator('#graduate-block-result')).toContainText('4 blocks; mean 2.0000');
 await page.locator('#graduate-series').fill('');
 await expect(page.locator('#graduate-block-result')).toContainText('Supply numeric observations');
 await expect(page.locator('#graduate-transport-study')).toContainText('independent reviewer');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});


test('the assembly fits the frame after a resize and the view controls change it',async({page},info)=>{
 test.skip(info.project.name!=='desktop');test.setTimeout(180_000);
 await page.goto('/antares-reactor.html');await expect(page.locator('#graphics-status')).toContainText('Drag to orbit');
 // Wait for projected camera frames, not a fixed wall-clock delay. The tight drift
 // tolerance keeps residual OrbitControls damping below the comparisons below.
 const anchors=()=>page.locator('#label-leaders').evaluate(async leaders=>{
  let current:number[]=[],steady=0;const deadline=performance.now()+60_000;
  while(steady<6){
   if(performance.now()>deadline)throw new Error('Camera projection did not settle.');
   await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
   const next=[...leaders.querySelectorAll('circle')].flatMap(item=>[Number(item.getAttribute('cx')),Number(item.getAttribute('cy'))]);
   steady=next.length>0&&next.length===current.length&&next.every((value,index)=>Math.abs(value-current[index])<.01)?steady+1:0;
   current=next;
  }
  return current;
 });
 const difference=(a:number[],b:number[])=>a.length===b.length?Math.max(...a.map((value,index)=>Math.abs(value-b[index]))):Infinity;
 const read=()=>page.locator('#label-leaders circle').evaluateAll(items=>items.flatMap(item=>[Number(item.getAttribute('cx')),Number(item.getAttribute('cy'))]));
 for(const width of [1440,900,390]){
  await page.setViewportSize({width,height:900});
  const fitted=await anchors();await page.locator('#home').click();expect(difference(await anchors(),fitted),'A resize must fit the same camera as Reset view').toBeLessThan(1);
 }
 await page.setViewportSize({width:1440,height:900});const start=await anchors();
 const frame=(await page.locator('#antares-scene').boundingBox())!;
 await page.mouse.move(frame.x+20,frame.y+frame.height-20);await page.mouse.down();await page.mouse.move(frame.x+90,frame.y+frame.height-40,{steps:5});await page.mouse.up();
 // Observe the drag response while inertia is active; Reset view must cancel it.
 await expect.poll(async()=>{const current=await read();return current.length===start.length?difference(current,start):0;}).toBeGreaterThan(2);
 await page.locator('#home').click();expect(difference(await anchors(),start)).toBeLessThan(1);
 await page.locator('#exploded').check();expect(difference(await anchors(),start)).toBeGreaterThan(2);
 await page.locator('#exploded').uncheck();expect(difference(await anchors(),start)).toBeLessThan(1);
 await page.locator('#cutaway').uncheck();await expect(page.locator('[data-label="pipes"]')).toHaveClass(/is-internal/);
});

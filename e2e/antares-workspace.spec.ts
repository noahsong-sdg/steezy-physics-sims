import {test,expect} from '@playwright/test';
test('Antares overview opens three separate visual subjects without progress controls',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/antares.html');
 await expect(page.locator('.project-note')).toContainText("not actually antares's reactor");await expect(page.locator('.antares-subjects article')).toHaveCount(3);await expect(page.locator('.antares-subjects canvas')).toHaveCount(3);await expect(page.locator('.antares-subjects h2')).toHaveText(['Reactor','Materials','Accelerator']);
 await expect(page.locator('#onboarding-current,#onboarding-earned,#onboarding-next,#onboarding-back,.eyebrow,#assembly')).toHaveCount(0);
 await page.getByRole('link',{name:'Reactor',exact:true}).click();await expect(page.locator('#reactor-component')).toBeVisible();await expect(page.locator('#reactor-component option')).toHaveCount(7);await expect(page.locator('.project-note')).toHaveCount(0);
 await page.locator('#reactor-component').selectOption('cycle');await expect(page.locator('#lesson-equation')).toContainText('η ≤');await expect(page.locator('#lesson-equation')).toContainText('66.67 %');
 await page.getByRole('button',{name:'turbine',exact:true}).first().focus();await expect(page.locator('#lesson-result')).toHaveText('66.67');
 await expect(page.locator('.study-model canvas')).toBeVisible();await expect(page.locator('.study-plots #lesson-plot')).toBeVisible();
 const panels=await page.locator('.study-workspace>section').evaluateAll(nodes=>nodes.map(node=>({x:node.getBoundingClientRect().x,w:node.getBoundingClientRect().width})));
 if(info.project.name==='desktop'){expect(panels[2].w/panels[0].w).toBeCloseTo(2,0);expect(panels[1].x).toBeGreaterThan(panels[0].x);}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
 await info.attach('reactor-workspace',{body:await page.screenshot(),contentType:'image/png'});
});
test('accelerator 3D selection and equations follow concept and charge state',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/antares-accelerator.html');await expect(page.locator('#accelerator-scene')).toBeVisible();
 await page.locator('#accelerator-input').fill('2');await expect(page.locator('#accelerator-equation')).toContainText('ΔK = qΔV');await expect(page.locator('#accelerator-result')).toHaveText('2');
 await page.locator('#accelerator-neutral').check();await expect(page.locator('#accelerator-result')).toHaveText('0');
 await page.locator('[data-accelerator="vacuum"]').click();await expect(page.locator('#accelerator-scene')).toHaveAttribute('data-concept','vacuum');await expect(page.locator('#accelerator-equation')).toContainText('exp(−τ)');await expect(page.locator('#accelerator-result')).toHaveText('0.1353');
 await page.locator('[data-accelerator="magnetic"]').click();await expect(page.locator('#accelerator-equation')).toContainText('|F|');await expect(page.locator('#accelerator-scene')).toHaveAttribute('data-concept','magnetic');
 await page.locator('#accelerator-scene').focus();await page.keyboard.press('ArrowLeft');expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await info.attach('accelerator-workspace',{body:await page.screenshot(),contentType:'image/png'});
});
test('materials keep recorded plots, atom identity, and engineering controls available',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/antares-materials.html');await expect(page.locator('#transport-select')).toBeEnabled();
 await expect(page.locator('.study-plots')).toContainText('κ = |J|');await expect(page.locator('.study-plots #transport-profile')).toHaveCount(1);await expect(page.locator('#transport-status')).toContainText('Complete');await expect(page.locator('#transport-profile .curve')).toHaveCount(1);await expect(page.locator('.study-reading #thermal-hot')).toHaveCount(1);
 await page.locator('#open-atoms').click();await expect(page.locator('#atomic-context')).toBeVisible();await page.locator('[data-atomic-record="prepared075"]').click();await expect(page.locator('#atomic-status')).toContainText('0.075 fs');
 await page.locator('[data-layer="buffer"]').click();await expect(page.locator('#antares-scene')).toHaveAttribute('aria-label',/^Generic TRISO/);
 await page.locator('#thermal-hot').fill('1000');await expect(page.locator('#thermal-screen')).toContainText('Margin target fails');
 expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await info.attach('materials-workspace',{body:await page.screenshot(),contentType:'image/png'});
});
test('old Antares lesson links open the corresponding subpage',async({page})=>{
 await page.goto('/antares.html#thermal-tradeoff');await expect(page.locator('.study-reading #thermal-tradeoff')).toBeVisible();await expect(page).toHaveURL(/antares-materials(?:\.html)?#thermal-tradeoff$/);
 await page.goto('/antares.html#accelerator-foundations');await expect(page.locator('#accelerator-scene')).toBeVisible();await expect(page).toHaveURL(/antares-accelerator(?:\.html)?#accelerator-foundations$/);
});
test('accelerator renders geometry and redraws after WebGL restoration',async({page})=>{
 await page.addInitScript(()=>{
  const state=window as unknown as {beamFrame?:{colors:number;draws:number}};let queued=false,draws=0;
  const prototype=WebGL2RenderingContext.prototype as unknown as Record<string,(...args:number[])=>unknown>;
  for(const method of ['drawArrays','drawElements']){const original=prototype[method]!;
   prototype[method]=function(this:WebGL2RenderingContext,...args:number[]){
    const result=original.apply(this,args);
    if((this.canvas as HTMLCanvasElement).id==='accelerator-scene'&&this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)===null&&!queued){queued=true;draws++;queueMicrotask(()=>{queued=false;if(this.isContextLost())return;const bytes=new Uint8Array(this.drawingBufferWidth*this.drawingBufferHeight*4);this.readPixels(0,0,this.drawingBufferWidth,this.drawingBufferHeight,this.RGBA,this.UNSIGNED_BYTE,bytes);const colors=new Set<number>();for(let i=0;i<bytes.length&&colors.size<=20;i+=4)colors.add(bytes[i]*65536+bytes[i+1]*256+bytes[i+2]);state.beamFrame={colors:colors.size,draws};});}
    return result;
   };
  }
 });
 await page.goto('/antares-accelerator.html');
 const frame=()=>page.evaluate(()=>(window as unknown as {beamFrame?:{colors:number;draws:number}}).beamFrame);
 await expect.poll(async()=>(await frame())?.colors??0).toBeGreaterThan(20);const before=(await frame())!.draws;
 await page.locator('#accelerator-scene').evaluate(async node=>{const gl=(node as HTMLCanvasElement).getContext('webgl2')!,extension=gl.getExtension('WEBGL_lose_context');if(!extension)throw new Error('Context-loss extension is required.');await new Promise<void>(resolve=>{node.addEventListener('webglcontextrestored',()=>resolve(),{once:true});node.addEventListener('webglcontextlost',()=>setTimeout(()=>extension.restoreContext(),100),{once:true});extension.loseContext();});});
 await expect.poll(async()=>(await frame())?.draws??0).toBeGreaterThan(before);expect((await frame())!.colors).toBeGreaterThan(20);
});

test('equations open derivations with keyboard access and retain the selected lesson',async({page})=>{
 await page.goto('/antares-reactor.html');await page.locator('#reactor-component').selectOption('cycle');
 const equation=page.locator('#lesson-equation [data-antares-derivation]');await equation.focus();await page.keyboard.press('Enter');
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();await expect(dialog).toContainText('total entropy change');await expect(dialog.locator('math')).toHaveCount(3);
 await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();await expect(equation).toBeFocused();
 await page.locator('#reactor-component').selectOption('pipes');await equation.click();await expect(dialog).toContainText('phase-change energy');await dialog.getByRole('button',{name:'Close derivation'}).click();
 await page.locator('#lesson-input').fill('750');await equation.click();await expect(dialog).toContainText('required mass flow');await page.keyboard.press('Escape');await expect(page.locator('#lesson-result')).toHaveText('187.5');
 await page.goto('/antares-materials.html');await expect(page.locator('.project-note')).toHaveCount(0);await expect(page.locator('.study-reading>.chapter-reading').first()).toContainText('coating function, atomic motion');
 await page.locator('[data-antares-derivation="transport"]').first().click();await expect(page.getByRole('dialog')).toContainText('two heat paths');await page.keyboard.press('Escape');
 await page.goto('/antares-accelerator.html');await expect(page.locator('.project-note')).toHaveCount(0);await page.locator('[data-accelerator="magnetic"]').click();
 await page.locator('#accelerator-equation [data-antares-derivation="magnetic"]').click();await expect(page.getByRole('dialog')).toContainText('dot product');await expect(page.getByRole('dialog')).toContainText('zero');
});

test('chapters explain the example before the experiment and keep figures connected',async({page})=>{
 await page.goto('/antares-reactor.html');
 await page.locator('#reactor-component').selectOption('cycle');
 await expect(page.locator('#component-reading')).toContainText('W = Qh − Qc');
 await expect(page.locator('#component-reading')).toContainText('666.7 and 750 W');
 await expect(page.locator('#component-practice')).not.toHaveAttribute('open');
 await expect(page.locator('#response-caption')).toContainText('reversible efficiency bound');
 const order=await page.locator('#component-lesson').evaluate(node=>[...node.querySelectorAll('h3,legend')].map(x=>x.textContent));
 expect(order.indexOf('A worked example')).toBeLessThan(order.indexOf('Change the input and compare Figure 2'));
 await page.locator('#component-reading [data-antares-derivation="cycle"]').click();await expect(page.getByRole('dialog')).toContainText('entropy');await page.keyboard.press('Escape');
 await page.locator('#reactor-component').selectOption('pipes');await expect(page.locator('#response-caption')).toContainText('Required vapor flow');await expect(page.locator('#component-reading')).not.toContainText('666.7');
 await page.goto('/antares-materials.html#vacancy-lesson');await expect(page.locator('#material-vacancy-appendix')).toHaveAttribute('open','');await expect(page.locator('#vacancy-state')).toBeVisible();
 await page.goto('/antares-materials.html');await expect(page.locator('#material-vacancy-appendix')).not.toHaveAttribute('open');
 await page.evaluate(()=>{location.hash='vacancy-lesson';});await expect(page.locator('#material-vacancy-appendix')).toHaveAttribute('open','');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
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

import {test,expect,type Page} from '@playwright/test';

async function draws(page:Page){
 return page.evaluate(()=>(window as unknown as {antaresGpuCalls:number}).antaresGpuCalls);
}
async function expectIdle(page:Page){
 await expect.poll(async()=>{
  const before=await draws(page);await page.waitForTimeout(300);
  return before>0&&await draws(page)===before;
 },{timeout:15000,message:'The main Antares canvas must stop GPU drawing after changes settle'}).toBe(true);
 const before=await draws(page);await page.waitForTimeout(600);expect(await draws(page)).toBe(before);
}

test('Antares GPU drawing stops when idle and follows selection, camera, flow, snapshots and context restoration',async({page})=>{
 await page.addInitScript(()=>{
  const state=window as unknown as {antaresGpuCalls:number};state.antaresGpuCalls=0;
  const prototype=WebGL2RenderingContext.prototype as unknown as Record<string,(...args:number[])=>unknown>;
  for(const method of ['clear','drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
   const original=prototype[method]!;
   prototype[method]=function(this:WebGL2RenderingContext,...args:number[]){
    if(this.canvas instanceof HTMLCanvasElement&&this.canvas.id==='antares-scene')state.antaresGpuCalls++;
    return original.apply(this,args);
   };
  }
 });
 await page.goto('/antares.html');
 await expect(page.locator('#graphics-status')).toHaveText('Drag to orbit · select a component');
 await expect(page.locator('#atoms')).toBeEnabled();
 await expectIdle(page);
 let before=await draws(page);
 await page.locator('[data-component="pipes"]').click();
 await expect.poll(()=>draws(page)).toBeGreaterThan(before);await expectIdle(page);
 before=await draws(page);
 await page.locator('#antares-scene').focus();await page.keyboard.press('ArrowLeft');
 await expect.poll(()=>draws(page)).toBeGreaterThan(before);await expectIdle(page);
 before=await draws(page);
 await page.locator('#flow-play').click();
 await expect.poll(async()=>Number(await page.locator('#flow-position').inputValue())).toBeGreaterThan(.02);
 await expect.poll(()=>draws(page)).toBeGreaterThan(before);
 before=await draws(page);await page.waitForTimeout(400);expect(await draws(page)).toBeGreaterThan(before);
 await page.locator('#flow-play').click();await expectIdle(page);
 await page.locator('#atoms').click();await expectIdle(page);
 await page.locator('#atomic-position').fill('0');await page.locator('#atomic-position').dispatchEvent('input');
 before=await draws(page);await page.locator('#atomic-play').click();
 await expect.poll(async()=>Number(await page.locator('#atomic-position').inputValue())).toBeGreaterThan(1);
 await expect.poll(()=>draws(page)).toBeGreaterThan(before);
 before=await draws(page);await page.waitForTimeout(400);expect(await draws(page)).toBeGreaterThan(before);
 await page.locator('#atomic-play').click();await expectIdle(page);
 // Compare restoration from a fresh, stationary camera, independent of the orbit checks.
 await page.reload();
 await expect(page.locator('#graphics-status')).toHaveText('Drag to orbit · select a component');
 await expect(page.locator('#atoms')).toBeEnabled();await expectIdle(page);
 const canvas=page.locator('#antares-scene'),imageBefore=await canvas.screenshot();before=await draws(page);
 await canvas.evaluate(async element=>{
  const gl=(element as HTMLCanvasElement).getContext('webgl2')!;
  const extension=gl.getExtension('WEBGL_lose_context');
  if(!extension)throw new Error('WEBGL_lose_context is required for this regression');
  await new Promise<void>((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(new Error('WebGL context did not restore')),15000);
   element.addEventListener('webglcontextrestored',()=>{clearTimeout(timeout);resolve();},{once:true});
   element.addEventListener('webglcontextlost',()=>setTimeout(()=>extension.restoreContext(),1000),{once:true});
   extension.loseContext();
  });
 });
 await expect.poll(()=>draws(page)).toBeGreaterThan(before);await expectIdle(page);
 const imageAfter=await canvas.screenshot();
 await test.info().attach('before-context-loss',{body:imageBefore,contentType:'image/png'});
 await test.info().attach('after-context-restoration',{body:imageAfter,contentType:'image/png'});
 expect(imageAfter.equals(imageBefore),'Restored studio render must match its pre-loss image').toBe(true);
});

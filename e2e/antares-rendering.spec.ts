import {selectTransportRecord,waitForTransportRecord} from './antares-record-ready.js';
import {openAntaresComponent} from './antares-course.js';
import {test,expect,type Page} from '@playwright/test';

// Preserve desktop resolution and dedicated high-DPI phone GPU coverage.
test.use({deviceScaleFactor:async({},use,info)=>{await use(info.project.name==='phone'?2:1);}});

async function trackDraws(page:Page){
 await page.addInitScript(()=>{
  const state=window as unknown as {antaresGpuCalls:number;antaresCaptureFrame?:boolean;antaresFrame?:{width:number;height:number;pixels:Uint8Array;calls:number}};state.antaresGpuCalls=0;
  let captureQueued=false;
  const prototype=WebGL2RenderingContext.prototype as unknown as Record<string,(...args:number[])=>unknown>;
  for(const method of ['clear','drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
   const original=prototype[method]!;
   prototype[method]=function(this:WebGL2RenderingContext,...args:number[]){
    if(this.canvas instanceof HTMLCanvasElement&&this.canvas.id==='antares-scene'){
     state.antaresGpuCalls++;
     if(state.antaresCaptureFrame&&!captureQueued&&method!=='clear'&&this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)===null){
      captureQueued=true;
      // Read the completed frame before the compositor discards the drawing buffer.
      queueMicrotask(()=>{
       captureQueued=false;
       if(this.isContextLost()||this.getParameter(this.READ_FRAMEBUFFER_BINDING)!==null)return;
       const width=this.drawingBufferWidth,height=this.drawingBufferHeight,pixels=new Uint8Array(width*height*4);
       this.readPixels(0,0,width,height,this.RGBA,this.UNSIGNED_BYTE,pixels);
       state.antaresFrame={width,height,pixels,calls:state.antaresGpuCalls};
      });
     }
    }
    return original.apply(this,args);
   };
  }
 });
}

async function framebuffer(page:Page){
 return page.evaluate(()=>{
  const frame=(window as unknown as {antaresFrame?:{width:number;height:number;pixels:Uint8Array;calls:number}}).antaresFrame;
  if(!frame)throw new Error('No completed Antares framebuffer was captured');
  let binary='';
  for(let offset=0;offset<frame.pixels.length;offset+=8192)binary+=String.fromCharCode(...frame.pixels.subarray(offset,offset+8192));
  const colors=new Set<number>(),view=new DataView(frame.pixels.buffer);
  for(let offset=0;offset<frame.pixels.length&&colors.size<=20;offset+=4)colors.add(view.getUint32(offset));
  return {width:frame.width,height:frame.height,bytes:btoa(binary),colors:colors.size,calls:frame.calls};
 });
}

async function draws(page:Page){
 return page.evaluate(()=>(window as unknown as {antaresGpuCalls:number}).antaresGpuCalls);
}
async function expectPlaybackDraw(page:Page,button:string,position:string){
 const sample=()=>page.evaluate(({button,position})=>({
  calls:(window as unknown as {antaresGpuCalls:number}).antaresGpuCalls,
  playing:document.querySelector(button)!.getAttribute('aria-pressed')==='true',
  position:Number(document.querySelector<HTMLInputElement>(position)!.value),
 }),{button,position});
 const before=await sample();expect(before.playing).toBe(true);
 // Software rendering can take more than 400 ms between animation frames.
 await expect.poll(async()=>{
  const current=await sample();
  return {playing:current.playing,drawn:current.calls>before.calls,advanced:current.position>before.position};
 },{timeout:15000}).toEqual({playing:true,drawn:true,advanced:true});
}
async function expectIdle(page:Page){
 await page.evaluate(async()=>{
  const calls=()=> (window as unknown as {antaresGpuCalls:number}).antaresGpuCalls;
  const observe=(settling:boolean)=>new Promise<void>((resolve,reject)=>{
   let previous=calls(),quietFrames=0;
   const timeout=setTimeout(()=>{cancelAnimationFrame(frame);reject(new Error('The main Antares canvas did not become idle across animation frames'));},15000);
   let frame=requestAnimationFrame(function sample(){
    const current=calls();
    if(current!==previous){
     if(!settling){clearTimeout(timeout);reject(new Error('The idle Antares canvas resumed GPU drawing'));return;}
     previous=current;quietFrames=0;
    }else quietFrames++;
    if(current>0&&quietFrames>=6){clearTimeout(timeout);resolve();return;}
    frame=requestAnimationFrame(sample);
   });
  });
  // Wall time alone can pass while a busy browser has not serviced the pending draw.
  await observe(true);await observe(false);
 });
}

test('Antares GPU drawing stops when idle and follows selection, camera, flow, snapshots and context restoration',async({page,deviceScaleFactor})=>{
 await trackDraws(page);
 await page.goto('/antares-reactor.html');
 await expect(page.locator('#graphics-status')).toHaveText('Drag to orbit · select a component');
 await expectIdle(page);
 let before=await draws(page);
 await openAntaresComponent(page,'pipes');
 await expect.poll(()=>draws(page),{timeout:15000}).toBeGreaterThan(before);await expectIdle(page);
 before=await draws(page);
 await page.locator('#antares-scene').focus();await page.keyboard.press('ArrowLeft');
 await expect.poll(()=>draws(page),{timeout:15000}).toBeGreaterThan(before);await expectIdle(page);
 before=await draws(page);
 await page.locator('#flow-play').click();
 await expect.poll(async()=>Number(await page.locator('#flow-position').inputValue()),{timeout:15000}).toBeGreaterThan(.02);
 await expect.poll(()=>draws(page),{timeout:15000}).toBeGreaterThan(before);
 await expectPlaybackDraw(page,'#flow-play','#flow-position');
 await page.locator('#flow-play').click();await expectIdle(page);
 await page.goto('/antares-materials.html');await selectTransportRecord(page,'l12extended','antares-sic-transport-l12-480ps.json');await expect(page.locator('#open-atoms')).toBeEnabled();await page.locator('#open-atoms').click();await expectIdle(page);
 await page.locator('#atomic-position').fill('0');await page.locator('#atomic-position').dispatchEvent('input');
 before=await draws(page);await page.locator('#atomic-play').click();
 await expect.poll(async()=>Number(await page.locator('#atomic-position').inputValue())).toBeGreaterThan(1);
 await expect.poll(()=>draws(page),{timeout:15000}).toBeGreaterThan(before);
 await expectPlaybackDraw(page,'#atomic-play','#atomic-position');
 await page.locator('#atomic-play').click();await expectIdle(page);
 // Compare restoration from a fresh, stationary camera, independent of the orbit checks.
 await page.addInitScript(()=>{(window as unknown as {antaresCaptureFrame:boolean}).antaresCaptureFrame=true;});
 await page.reload();
 await expect(page.locator('#graphics-status')).toHaveText('Drag to orbit · select a component');
 await waitForTransportRecord(page,'l12final','antares-sic-transport-l12-1920ps.json');await expect(page.locator('#open-atoms')).toBeDisabled();await expectIdle(page);
 const canvas=page.locator('#antares-scene'),imageBefore=await canvas.screenshot(),frameBefore=await framebuffer(page);before=await draws(page);
 const css=await canvas.boundingBox();expect(css).not.toBeNull();
 expect(Math.abs(frameBefore.width-css!.width*deviceScaleFactor!),'Antares must render at the selected device pixel ratio').toBeLessThanOrEqual(2);
 expect(Math.abs(frameBefore.height-css!.height*deviceScaleFactor!)).toBeLessThanOrEqual(2);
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
 await expect.poll(()=>draws(page),{timeout:15000}).toBeGreaterThan(before);await expectIdle(page);
 const imageAfter=await canvas.screenshot();
 await test.info().attach('before-context-loss',{body:imageBefore,contentType:'image/png'});
 await test.info().attach('after-context-restoration',{body:imageAfter,contentType:'image/png'});
 const frameAfter=await framebuffer(page);
 expect(frameAfter.calls,'Restoration must capture a new default-framebuffer draw').toBeGreaterThan(before);
 expect(frameBefore.colors,'The initial framebuffer must contain rendered geometry').toBeGreaterThan(20);
 expect(frameAfter.colors,'The restored framebuffer must contain rendered geometry').toBeGreaterThan(20);
 expect(frameBefore.width).toBeGreaterThan(0);expect(frameBefore.height).toBeGreaterThan(0);
 expect(Buffer.from(frameBefore.bytes,'base64')).toHaveLength(frameBefore.width*frameBefore.height*4);
 expect(Buffer.from(frameAfter.bytes,'base64')).toHaveLength(frameAfter.width*frameAfter.height*4);
 expect([frameAfter.width,frameAfter.height]).toEqual([frameBefore.width,frameBefore.height]);
 // Fractional CSS canvas scaling can change compositor PNG rounding after restoration.
 // Compare every actual GPU color byte instead, with no pixel tolerance.
 expect(Buffer.from(frameAfter.bytes,'base64').equals(Buffer.from(frameBefore.bytes,'base64')),'Restored studio framebuffer must match every pre-loss color byte').toBe(true);
});

import {test,expect,type Page} from '@playwright/test';

// Preserve desktop resolution and dedicated high-DPI phone GPU coverage.
test.use({deviceScaleFactor:async({},use,info)=>{await use(info.project.name==='phone'?2:1);}});

async function trackFrame(page:Page){
 await page.addInitScript(()=>{
  const state=window as unknown as {reactorFrame?:{width:number;height:number;pixels:Uint8Array;sequence:number}};
  let queued=false,sequence=0;
  const prototype=WebGL2RenderingContext.prototype as unknown as Record<string,(...args:number[])=>unknown>;
  for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
   const original=prototype[method]!;
   prototype[method]=function(this:WebGL2RenderingContext,...args:number[]){
    if(this.canvas instanceof HTMLCanvasElement&&this.canvas.closest('#fusion-apparatus')&&!queued&&this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)===null){
     queued=true;
     // Capture the completed GPU frame before the compositor discards its buffer.
     queueMicrotask(()=>{
      queued=false;
      if(this.isContextLost()||this.getParameter(this.READ_FRAMEBUFFER_BINDING)!==null)return;
      const width=this.drawingBufferWidth,height=this.drawingBufferHeight,pixels=new Uint8Array(width*height*4);
      this.readPixels(0,0,width,height,this.RGBA,this.UNSIGNED_BYTE,pixels);
      state.reactorFrame={width,height,pixels,sequence:++sequence};
     });
    }
    return original.apply(this,args);
   };
  }
 });
}
async function frame(page:Page){
 return page.evaluate(()=>{
  const frame=(window as unknown as {reactorFrame?:{width:number;height:number;pixels:Uint8Array;sequence:number}}).reactorFrame;
  if(!frame)throw new Error('No completed reactor GPU frame was captured');
  let binary='';for(let offset=0;offset<frame.pixels.length;offset+=8192)binary+=String.fromCharCode(...frame.pixels.subarray(offset,offset+8192));
  const colors=new Set<number>(),view=new DataView(frame.pixels.buffer);
  for(let offset=0;offset<frame.pixels.length&&colors.size<=20;offset+=4)colors.add(view.getUint32(offset));
  return {width:frame.width,height:frame.height,bytes:btoa(binary),colors:colors.size,sequence:frame.sequence};
 });
}

// The numerical model is allowed to change. With its overlays hidden, the same
// SI hardware viewed from the same user pose must produce the same GPU frame.
test('reactor recalculation preserves a user-framed hardware view',async({page,deviceScaleFactor},info)=>{
 await trackFrame(page);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html?machine=source');
 const reactor=page.locator('#fusion-apparatus'),canvas=reactor.locator('canvas');
 await expect(canvas).toBeVisible({timeout:30_000});
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.locator('.coupled-target')).toHaveAttribute('data-status','accepted',{timeout:30_000});
 await page.getByRole('tab',{name:'View',exact:true}).click();
 const view=page.getByRole('tabpanel',{name:'View',exact:true});
 const surfaces=view.locator('.apparatus-state');
 await surfaces.locator(':scope > summary').click();
 await surfaces.getByLabel('3D result layer',{exact:true}).selectOption('hardware');
 await surfaces.locator(':scope > summary').click();
 const processes=view.locator('.reactor-processes');
 await processes.locator(':scope > summary').click();
 for(const name of ['beam','neutrons','heat','reactions'])await processes.getByLabel(`Show ${name}`,{exact:true}).uncheck();
 await processes.locator(':scope > summary').click();
 await canvas.focus();await canvas.press('ArrowRight');await canvas.press('+');
 await expect(canvas).toBeFocused();
 // Hide HTML overlays during capture. Keep the layout and camera unchanged.
 const capture={style:'#fusion-apparatus *,.world-context,.world-dock{visibility:hidden!important}#fusion-apparatus canvas{visibility:visible!important;outline:none!important}'};
 const before=await canvas.screenshot(capture),frameBefore=await frame(page);
 expect(frameBefore.colors,'the captured GPU frame must contain rendered hardware').toBeGreaterThan(20);
 const resolution=await canvas.evaluate(element=>{
  const size=element.getBoundingClientRect(),gl=(element as HTMLCanvasElement).getContext('webgl2')!;
  return {width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,cssWidth:size.width,cssHeight:size.height};
 });
 expect(Math.abs(resolution.width-resolution.cssWidth*deviceScaleFactor!),'Marathon must render at the selected device pixel ratio').toBeLessThanOrEqual(2);
 expect(Math.abs(resolution.height-resolution.cssHeight*deviceScaleFactor!)).toBeLessThanOrEqual(2);
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 const current=page.locator('#fusion-beamCurrentA'),oldCurrent=await current.inputValue();
 await current.press('ArrowRight');await expect(current).not.toHaveValue(oldCurrent);
 await expect(page.locator('.coupled-target')).toHaveAttribute('data-status','pending');
 await expect(page.locator('.coupled-target')).toHaveAttribute('data-status','accepted',{timeout:30_000});
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await canvas.focus();await expect(canvas).toBeFocused();
 await expect.poll(async()=>(await frame(page)).sequence).toBeGreaterThan(frameBefore.sequence);
 const after=await canvas.screenshot(capture),frameAfter=await frame(page);
 await info.attach('reactor-camera-before',{body:before,contentType:'image/png'});
 await info.attach('reactor-camera-after',{body:after,contentType:'image/png'});
 await info.attach('reactor-frame-comparison',{body:JSON.stringify({pngEqual:after.equals(before),beforeSequence:frameBefore.sequence,afterSequence:frameAfter.sequence}),contentType:'application/json'});
 const {sequence:beforeSequence,...beforePixels}=frameBefore,{sequence:afterSequence,...afterPixels}=frameAfter;
 expect(afterSequence).toBeGreaterThan(beforeSequence);
 expect(afterPixels,'same geometry must retain the exact GPU frame through pending and acceptance').toEqual(beforePixels);
 expect(errors).toEqual([]);
});

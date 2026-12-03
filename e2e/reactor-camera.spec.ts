import {test,expect} from '@playwright/test';

// Keep high-DPI GPU coverage here; layout journeys use one pixel per CSS pixel.
test.use({deviceScaleFactor:2});

// The numerical model is allowed to change. With its overlays hidden, the same
// SI hardware viewed from the same user pose must produce the same GPU frame.
test('reactor recalculation preserves a user-framed hardware view',async({page},info)=>{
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
 const before=await canvas.screenshot(capture);
 const resolution=await canvas.evaluate(element=>{
  const size=element.getBoundingClientRect(),gl=(element as HTMLCanvasElement).getContext('webgl2')!;
  return {width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,cssWidth:size.width,cssHeight:size.height};
 });
 expect(Math.abs(resolution.width-resolution.cssWidth*2),'Marathon must render two physical pixels per CSS pixel').toBeLessThanOrEqual(2);
 expect(Math.abs(resolution.height-resolution.cssHeight*2)).toBeLessThanOrEqual(2);
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 const current=page.locator('#fusion-beamCurrentA'),oldCurrent=await current.inputValue();
 await current.press('ArrowRight');await expect(current).not.toHaveValue(oldCurrent);
 await expect(page.locator('.coupled-target')).toHaveAttribute('data-status','pending');
 await expect(page.locator('.coupled-target')).toHaveAttribute('data-status','accepted',{timeout:30_000});
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await canvas.focus();await expect(canvas).toBeFocused();
 const after=await canvas.screenshot(capture);
 await info.attach('reactor-camera-before',{body:before,contentType:'image/png'});
 await info.attach('reactor-camera-after',{body:after,contentType:'image/png'});
 expect(after.equals(before),'same geometry must retain the orbit, zoom, pan and frame through pending and acceptance').toBe(true);
 expect(errors).toEqual([]);
});

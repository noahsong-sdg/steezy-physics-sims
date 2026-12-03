import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {test,expect} from '@playwright/test';

test('assumed failure limits stop the model, show the cause and restore the hardware after input correction',async({page},info)=>{
 await page.addInitScript(()=>{
  const state=window as unknown as {fuelRequests:number;fuelReplies:number;holdFuelRequests:boolean;failFuelRequest?:boolean;releaseFuelRequests:()=>void};
  state.fuelRequests=0;state.fuelReplies=0;state.holdFuelRequests=false;
  const queued:(()=>void)[]=[],tracked=new WeakSet<Worker>(),post=Worker.prototype.postMessage as (message:unknown,options?:Transferable[]|StructuredSerializeOptions)=>void;
  state.releaseFuelRequests=()=>{state.holdFuelRequests=false;for(const send of queued.splice(0))send();};
  Worker.prototype.postMessage=function(...args:[message:unknown,options?:Transferable[]|StructuredSerializeOptions]){
   if((args[0] as {kind?:string}|undefined)?.kind==='fuel-centrifuge'){
    state.fuelRequests++;
    if(state.failFuelRequest){args[0]={...(args[0] as object),config:{...(args[0] as {config:object}).config,gasK:0}};state.failFuelRequest=false;}
    if(!tracked.has(this)){tracked.add(this);this.addEventListener('message',event=>{if(event.data.kind==='fuel-centrifuge')state.fuelReplies++;});}
    if(state.holdFuelRequests){queued.push(()=>post.apply(this,args));return;}
   }
   return post.apply(this,args);
  };
 });
 const requests=()=>page.evaluate(()=>(window as unknown as {fuelRequests:number}).fuelRequests);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html');
 await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 const initialRequests=await requests();
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.locator('#fuel-controls').getByText('Failure limits',{exact:true}).click();
 const pressure=page.locator('#fuel-failure-pressurePa'),liner=page.locator('#fuel-failure-linerK');
 await pressure.fill('1');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await expect(page.locator('#fuel-failure')).toHaveAttribute('data-state','failed');
 await expect(page.locator('#fuel-failure')).toContainText('Pressure limit reached at 0 s');
 await expect(page.locator('#fuel-motion-time')).toHaveValue('0');
 await expect(page.locator('#fuel-motion-play')).toHaveText('Play');await expect(page.locator('#fuel-power')).toBeDisabled();
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await expect(page.locator('#fuel-failure')).toBeVisible();await expect(page.locator('#fuel-render .apparatus-frame').first()).toHaveAttribute('data-failure-state','failed');
 await expect(page.locator('#fuel-failure').getByRole('button',{name:'Rewind',exact:true})).toBeDisabled();
 await info.attach('failure-illustration',{body:await page.screenshot(),contentType:'image/png'});
 await page.locator('#fuel-motion-mode').selectOption('equilibrium');await expect(page.locator('#fuel-failure')).toBeHidden();
 await page.locator('#fuel-motion-mode').selectOption('transport');await expect(page.locator('#fuel-failure')).toBeVisible();
 await page.locator('#fuel-failure').getByRole('button',{name:'Change limits',exact:true}).click();
 await expect(pressure).toBeFocused();
 await pressure.fill('1000');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await expect(page.locator('#fuel-failure')).toBeHidden();
 await liner.fill('900');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await expect(liner).toHaveValue('900');expect(Number(await page.locator('#fuel-linerK').inputValue())).toBeGreaterThan(900);
 await expect(page.locator('#fuel-failure')).toHaveAttribute('data-state','failed');
 await expect(page.locator('#fuel-failure')).toContainText('Thermal limit reached at 0 s');
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.locator('#fuel-failure').getByRole('button',{name:'Change limits',exact:true}).click();
 await expect(liner).toBeFocused();
 await liner.fill('1800');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await expect(page.locator('#fuel-failure')).toBeHidden();
 await pressure.fill('');await expect(page.locator('#fuel-failure')).toContainText('Check failure limits');await expect(page.locator('#fuel-export')).toBeDisabled();
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.locator('#fuel-motion-play').click();
 await expect(page.locator('#fuel-motion-play')).toHaveText('Play');await expect(page.locator('#fuel-motion-play')).toHaveAttribute('aria-pressed','false');
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await pressure.fill('1000');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await page.getByRole('tab',{name:'View',exact:true}).click();await expect(page.locator('#fuel-failure')).toBeHidden();
 expect(await requests(),'assessment-only edits must keep the accepted trajectory').toBe(initialRequests);
 // A real physical edit still replaces the trajectory. Invalid limits during that
 // request must remain invalid when the new result arrives, without resubmitting it.
 await page.evaluate(()=>{(window as unknown as {holdFuelRequests:boolean}).holdFuelRequests=true;});
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.locator('#fuel-durationS').press('Home');
 await expect.poll(requests).toBe(initialRequests+1);
 await pressure.fill('');await expect(page.locator('#fuel-export')).toBeDisabled();
 const replies=await page.evaluate(()=>(window as unknown as {fuelReplies:number}).fuelReplies);
 await page.evaluate(()=>(window as unknown as {releaseFuelRequests:()=>void}).releaseFuelRequests());
 await expect.poll(()=>page.evaluate(()=>(window as unknown as {fuelReplies:number}).fuelReplies),{timeout:30_000}).toBe(replies+1);
 await expect(page.locator('#fuel-export')).toHaveAttribute('data-calculation-state','failed');
 await expect(page.locator('#fuel-export')).toBeDisabled();
 await expect(page.locator('#fuel-failure')).toContainText('Check failure limits');
 await pressure.fill('1000');await expect(page.locator('#fuel-export')).toBeEnabled();
 expect(await requests(),'correcting limits must reuse the replacement trajectory').toBe(initialRequests+1);
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 const pending=page.waitForEvent('download');await page.locator('#fuel-export').click();
 const download=await pending,bytes=await readFile((await download.path())!);
 const packet=JSON.parse((download.suggestedFilename().endsWith('.gz')?gunzipSync(bytes):bytes).toString());
 expect(packet.result.config.durationS).toBe(.01);
 expect(packet.failureIllustration.limits.pressurePa).toBe(1000);
 // A rejected physical request has no accepted trajectory to reassess.
 await page.evaluate(()=>{(window as unknown as {failFuelRequest:boolean}).failFuelRequest=true;});
 await page.getByRole('tab',{name:'Controls',exact:true}).click();await page.locator('#fuel-durationS').press('ArrowRight');
 await expect.poll(requests).toBe(initialRequests+2);
 await expect(page.locator('#fuel-export')).toHaveAttribute('data-calculation-state','failed');
 const failureMessage=await page.locator('#fuel-export').getAttribute('data-calculation-error');expect(failureMessage).toBeTruthy();
 await pressure.fill('');await expect(page.locator('#fuel-failure')).toContainText('Check failure limits');
 await pressure.fill('2000');
 await expect(page.locator('#fuel-export')).toHaveAttribute('data-calculation-error',failureMessage!);
 await expect(page.locator('#fuel-render .fuel-status')).toHaveText(failureMessage!);
 await expect(page.locator('#fuel-export')).toHaveAttribute('data-calculation-state','failed');await expect(page.locator('#fuel-export')).toBeDisabled();
 expect(await requests()).toBe(initialRequests+2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 expect(errors).toEqual([]);
});

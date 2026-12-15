import {test,expect} from '@playwright/test';

test('machine navigation preserves the accepted centrifuge state and inspector keyboard navigation',async({page,context})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html');
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 const current=await page.locator('#fuel-currentA').inputValue(),duration=await page.locator('#fuel-durationS').inputValue();
 await page.locator('#fuel-motion-time').press('End');
 const time=await page.locator('#fuel-motion-time').inputValue(),pages=context.pages().length;
 await page.getByRole('tab',{name:'Controls',exact:true}).focus();
 await page.keyboard.press('ArrowRight');
 await expect(page.getByRole('tab',{name:'Plots',exact:true})).toBeFocused();
 await expect(page.getByRole('tabpanel',{name:'Plots',exact:true})).toBeVisible();
 const divider=page.getByRole('separator',{name:'Inspector width'});
 await expect(divider).toHaveAttribute('aria-valuenow','380');
 await divider.focus();await divider.press('ArrowLeft');await expect(divider).toHaveAttribute('aria-valuenow','400');
 await divider.press('Home');await expect(divider).toHaveAttribute('aria-valuenow','280');
 const handle=(await divider.boundingBox())!;await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);await page.mouse.down();await page.mouse.move(page.viewportSize()!.width-380,handle.y+handle.height/2);await page.mouse.up();
 await expect(divider).toHaveAttribute('aria-valuenow','380');
 await page.getByRole('link',{name:'Beam Target',exact:true}).click();
 await expect(page).toHaveURL(/marathon\.html\?machine=source$/);
 await expect(page.locator('#fusion-apparatus canvas')).toBeVisible();
 await page.getByRole('navigation',{name:'Machine',exact:true}).locator('a[data-study=centrifuge]').click();
 await expect(page.locator('#fuel-render canvas')).toBeVisible();
 await expect(page.locator('#fuel-currentA')).toHaveValue(current);
 await expect(page.locator('#fuel-durationS')).toHaveValue(duration);
 await expect(page.locator('#fuel-motion-time')).toHaveValue(time);
 await expect(page.locator('#fuel-export')).toBeEnabled();
 expect(context.pages()).toHaveLength(pages);expect(errors).toEqual([]);
});

test('Learn reuses the existing reader and keeps actions, references and reading state beside the simulator',async({page,context})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/marathon.html');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await expect(page.getByRole('tab',{name:'Goal',exact:true})).toHaveCount(0);
 await expect(page.locator('iframe')).toHaveCount(0);
 await page.locator('#fuel-motion-time').press('End');const time=await page.locator('#fuel-motion-time').inputValue(),current=await page.locator('#fuel-currentA').inputValue(),pages=context.pages().length;
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 const reader=page.frameLocator('iframe[title="Docs and tutorials"]');
 await expect(page.locator('iframe')).toHaveAttribute('src','/guide.html');
 await expect(reader.getByRole('heading',{name:'Tutorial 2 · Rotation and separation',exact:true})).toBeVisible();
 await reader.getByRole('link',{name:'Show angular momentum',exact:true}).click();
 await expect(page.getByRole('tab',{name:'Plots',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.locator('#fuel-plot')).toHaveValue('momentum');
 await expect(page.locator('#fuel-motion-time')).toHaveValue(time);await expect(page.locator('#fuel-currentA')).toHaveValue(current);
 await page.evaluate(()=>window.postMessage({type:'mass-spinner:guide-action',action:'current',requestId:'forged'},location.origin));
 await expect(page.getByRole('tab',{name:'Plots',exact:true})).toHaveAttribute('aria-selected','true');
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(reader.getByRole('heading',{name:'Tutorial 2 · Rotation and separation',exact:true})).toBeVisible();
 await page.locator('#fuel-export').evaluate((button:HTMLButtonElement)=>{button.disabled=true;});
 await reader.getByRole('link',{name:'Show angular momentum',exact:true}).click();
 await expect(reader.locator('#reader-status')).toHaveText('Waiting for the calculated run and controls…');
 await reader.locator('body').evaluate(()=>window.scrollTo(0,0));
 await page.getByRole('button',{name:'Contents',exact:true}).click();
 await page.locator('#fuel-export').evaluate((button:HTMLButtonElement)=>{button.disabled=false;});
 await expect(page.getByRole('tab',{name:'Learn',exact:true})).toHaveAttribute('aria-selected','true');
 await reader.getByRole('link',{name:'Collection',exact:true}).click();
 await reader.locator('[data-guide-action=stageExperiment]').first().click();
 await expect(reader.getByRole('heading',{name:'Why use more than one stage?',exact:true})).toBeVisible();
 await expect(reader.locator('#reader-status')).toBeEmpty();
 await expect(page.locator('#fuel-plot')).toHaveValue('momentum');
 await reader.locator('body').evaluate(()=>window.scrollTo(0,0));
 await page.getByRole('button',{name:'Contents',exact:true}).click();
 await reader.locator('a[href="/tutorial-07.html"]').click();
 await reader.getByRole('link',{name:'Open the source example',exact:true}).first().click();
 await expect(page).toHaveURL(/machine=source/);await expect(page.locator('#fusion-beamCurrentA')).toBeFocused();
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(reader.getByRole('heading',{name:'Tutorial 7 · Beam-driven neutron source',exact:true})).toBeVisible();
 await page.getByRole('navigation',{name:'Machine',exact:true}).locator('a[data-study=centrifuge]').click();
 await expect(page.locator('#fuel-motion-time')).toHaveValue(time);await expect(page.locator('#fuel-currentA')).toHaveValue(current);
 expect(await reader.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(context.pages()).toHaveLength(pages);expect(errors).toEqual([]);
});

test('saved tutorial links restore the lesson and select the requested live plot',async({page})=>{
 await page.goto('/marathon.html?lesson=%2Fguide.html%23momentum&try=momentum');
 await expect(page.locator('#fuel-plot')).toHaveValue('momentum',{timeout:30_000});
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(page.frameLocator('iframe[title="Docs and tutorials"]').getByRole('heading',{name:'2. What sets the rotation speed?',exact:true})).toBeVisible();
});

test('Learn navigation folds down, returns up and resets on a new page',async({page})=>{
 let release!:()=>void;const graphics=new Promise<void>(resolve=>{release=resolve;});
 await page.route('**/assets/fuel-centrifuge-geometry-*.js',async route=>{await graphics;await route.continue();});
 try{
 await page.goto('/marathon.html');
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 const reader=page.frameLocator('iframe[title="Docs and tutorials"]');
 const scroll=async(position:number|'bottom')=>reader.locator('body').evaluate(async(_,value)=>{
  window.scrollTo(0,value==='bottom'?document.documentElement.scrollHeight:value);
  // Scroll events and the toolbar's resulting iframe resize settle during rendering.
  for(let i=0;i<3;i++)await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
 },position);
 const navigation=page.getByRole('navigation',{name:'Reading navigation'});
 await expect(reader.getByRole('heading',{name:'Tutorial 2 · Rotation and separation',exact:true})).toBeVisible();
 await expect(navigation).toBeVisible();
 await scroll(600);
 await expect(navigation).toBeHidden();
 await expect(page.getByRole('tab',{name:'Learn',exact:true})).toBeVisible();
 await scroll(400);
 await expect(navigation).toBeVisible();
 await scroll('bottom');
 await expect(navigation).toBeHidden();
 await scroll(0);
 await expect(navigation).toBeVisible();
 await page.getByRole('button',{name:'Contents',exact:true}).click();
 await expect(reader.getByRole('heading',{name:'Docs & tutorials',exact:true})).toBeVisible();
 await expect(navigation).toBeVisible();
 }finally{release();}
});

test('Learn evidence actions open the existing qualification page with the current shell',async({page})=>{
 await page.goto('/marathon.html?lesson=%2Ftutorial-06.html');
 const reader=page.frameLocator('iframe[title="Docs and tutorials"]');
 await reader.locator('[data-guide-action=modelInfo]').first().click();
 await expect(reader.getByRole('heading',{name:'Public-data qualification campaign',exact:true})).toBeVisible();
 await expect(page.getByRole('tab',{name:'Learn',exact:true})).toHaveAttribute('aria-selected','true');
});

test('end-of-run lesson actions use the accepted timeline before graphics finish loading',async({page})=>{
 let release!:()=>void;const graphics=new Promise<void>(resolve=>{release=resolve;});
 await page.route('**/assets/fuel-centrifuge-geometry-*.js',async route=>{await graphics;await route.continue();});
 try{
  await page.goto('/marathon.html');
  await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
  await page.locator('#fuel-durationS').evaluate((input:HTMLInputElement)=>{input.value='2';input.dispatchEvent(new Event('input',{bubbles:true}));});
  await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
  await expect(page.locator('#fuel-motion-time')).toHaveAttribute('max','2');
  await expect(page.locator('#fuel-render canvas')).toHaveCount(0);
  await page.getByRole('tab',{name:'Learn',exact:true}).click();
  await page.frameLocator('iframe[title="Docs and tutorials"]').locator('[data-guide-action=composition]').click();
  await expect(page.locator('#fuel-motion-time')).toHaveValue('2');
  release();await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
  await expect(page.locator('#fuel-motion-time')).toHaveValue('2');
 }finally{release();}
});

test('ordinary lesson navigation cancels a pending plot without cancelling reference completion',async({page})=>{
 await page.goto('/marathon.html');await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await expect(page.locator('#fuel-motion-play')).toHaveCSS('font-family','"Space Grotesk", system-ui, -apple-system, sans-serif');
 const plot=await page.locator('#fuel-plot').inputValue();
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Density slice',exact:true})).toHaveCSS('font-family',/Michroma/);
 await expect(page.getByRole('heading',{name:'What drives the rotation',exact:true})).toHaveCSS('font-family',/Michroma/);
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 const reader=page.frameLocator('iframe[title="Docs and tutorials"]');
 await reader.getByRole('heading',{name:'Tutorial 2 · Rotation and separation',exact:true}).waitFor();
 await page.locator('#fuel-export').evaluate((button:HTMLButtonElement)=>{button.disabled=true;});
 await reader.getByRole('link',{name:'Show angular momentum',exact:true}).click();
 await expect(reader.locator('#reader-status')).toHaveText('Waiting for the calculated run and controls…');
 await reader.getByRole('link',{name:'04 · collection',exact:true}).click();
 await expect(reader.getByRole('heading',{name:'Tutorial 4 · Purity and recovery',exact:true})).toBeVisible();
 await page.locator('#fuel-export').evaluate((button:HTMLButtonElement)=>{button.disabled=false;});
 await expect(page.getByRole('tab',{name:'Learn',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.locator('#fuel-plot')).toHaveValue(plot);
 await reader.locator('[data-guide-action=stageExperiment]').first().click();
 await expect(reader.getByRole('heading',{name:'Why use more than one stage?',exact:true})).toBeVisible();
 await expect(reader.locator('#reader-status')).toBeEmpty();
});

for(const [lesson,label,hash] of [['/learn.html','Fab TCO & SPOF explorer','#explorer'],['/studies.html','xLight EUV FEL','']] as const){
 test(`embedded ${lesson} opens xLight${hash} outside the reader`,async({page,context})=>{
  await page.goto(`/marathon.html?lesson=${encodeURIComponent(lesson)}`);
  const reader=page.frameLocator('iframe[title="Docs and tutorials"]');
  const link=reader.getByRole('link',{name:label,exact:true});
  await expect(link).toHaveAttribute('target','_blank');
  const opened=context.waitForEvent('page');await link.click();const study=await opened;
  await study.waitForLoadState('domcontentloaded');
  await expect(study).toHaveURL(new URL(`/xlight.html${hash}`,page.url()).href);
  expect(await study.evaluate(()=>window.opener)).toBeNull();
  await expect(page).toHaveURL(/\/marathon\.html\?/);
  await expect(page.locator('iframe')).toHaveAttribute('src',lesson);
  await study.close();
 });
}

import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('heat and collection illustrations explain direction and inventory with accessible working controls',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('/tutorial-03.html#flow');const heat=page.locator('[data-heat-example]');
 await expect(heat.locator('[data-heat-motion]')).toBeEnabled();
 await heat.getByRole('button',{name:'Wall hotter',exact:true}).click();await expect(heat).toHaveAttribute('data-case','wall');
 await expect(heat.locator('[data-heat-reading]')).toContainText('flows inward');
 await heat.getByRole('button',{name:'Pause motion',exact:true}).click();await expect(heat).toHaveAttribute('data-motion','paused');
 await info.attach('heat-direction',{body:await heat.screenshot(),contentType:'image/png'});
 await heat.getByRole('button',{name:'Same temperature',exact:true}).click();await expect(heat.locator('[data-heat-reading]')).toContainText('no heat flow by conduction');
 expect(await heat.locator('.heat-flow:visible').count()).toBe(0);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await expect(heat.locator('[data-heat-motion]')).toBeEnabled();
 await expect(heat).toHaveAttribute('data-motion','paused');await expect(heat.locator('[data-heat-motion]')).toHaveText('Play motion');
 await page.goto('/tutorial-04.html#sample');const cut=page.locator('[data-collection-example]'),radius=cut.getByRole('slider');
 await expect(radius).toBeEnabled();
 const samples=JSON.parse((await cut.getAttribute('data-cut-values'))!) as [number,number,number|null,number][];
 for(const index of [0,1,25,65,100,0]){
  await radius.fill(String(index));
  const [light,heavy,purity,recovery]=samples[index];
  await expect(cut.locator('[data-cut-area]')).toHaveAttribute('r',String(110*(index/100)));
  await expect(cut.locator('[data-cut-boundary]')).toHaveAttribute('r',String(110*(index/100)));
  await expect(cut.locator('[data-cut-light]')).toHaveText(index===1?'<0.1':light.toFixed(1));
  await expect(cut.locator('[data-cut-heavy]')).toHaveText(index===1?'<0.1':heavy.toFixed(1));
  await expect(cut.locator('[data-cut-purity]')).toHaveText(purity===null?'undefined':`${(purity*100).toFixed(1)}%`);
  await expect(cut.locator('[data-cut-recovery]')).toHaveText(index===1?'<0.1%':`${(recovery*100).toFixed(1)}%`);
  expect(await cut.locator('[data-cut-particle]').evaluateAll((dots,fraction)=>dots.every(dot=>dot.classList.contains('cut-outside')===(Number((dot as SVGElement).dataset.cutParticle)>fraction)),index/100)).toBe(true);
  await expect(cut.locator('[data-cut-reading]')).toHaveAttribute('aria-live','polite');
 }
 await radius.press('Home');
 await expect(cut.locator('[data-cut-purity]')).toHaveText('undefined');await expect(cut.locator('[data-cut-recovery]')).toHaveText('0.0%');
 await radius.press('ArrowRight');await expect(cut.locator('[data-cut-light]')).toHaveText('<0.1');await expect(cut.locator('[data-cut-heavy]')).toHaveText('<0.1');
 await expect(cut.locator('[data-cut-recovery]')).toHaveText('<0.1%');await expect(cut.locator('[data-cut-purity]')).not.toHaveText('undefined');
 await radius.press('End');await expect(cut.locator('[data-cut-purity]')).toHaveText('50.0%');await expect(cut.locator('[data-cut-recovery]')).toHaveText('100.0%');
 for(let i=0;i<35;i++)await radius.press('ArrowLeft');await expect(radius).toHaveValue('65');
 await expect(cut.locator('[data-cut-purity]')).not.toHaveText('50.0%');
 await info.attach('collection-cut',{body:await cut.screenshot(),contentType:'image/png'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);expect(errors).toEqual([]);
});

for(const [number,route]of [[1,'/start.html'],[2,'/guide.html'],[3,'/tutorial-03.html'],[4,'/tutorial-04.html'],[5,'/tutorial-05.html'],[6,'/tutorial-06.html'],[7,'/tutorial-07.html']] as const){
 test(`tutorial ${number} renders independently with readable diagrams, math and navigation`,async({page},info)=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(route);await expect(page.locator('h1')).toContainText(`Tutorial ${number}`);
  await expect(page.locator('figure svg')).not.toHaveCount(0);
  await expect(page.locator('.katex-error')).toHaveCount(0);
  const link=page.locator('.guide-contents').first().getByRole('link').last(),target=await link.getAttribute('href');
  await link.click();await expect(page.locator(target!)).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  // Exercise the shared disclosure behavior once per page, including every worked answer.
  let checked=0;
  // Native details expose a group, not an ARIA button, in Playwright.
  for(const disclosure of await page.getByRole('main').getByRole('group',{includeHidden:true}).all()){
   const state=await disclosure.evaluate(element=>element instanceof HTMLDetailsElement?{label:element.firstElementChild!.textContent!.trim(),open:element.open}:null);
   if(!state||!await disclosure.isVisible())continue;
   if(!state.open)await disclosure.getByText(state.label,{exact:true}).first().click();
   await expect(disclosure).toHaveAttribute('open','');
   checked++;
  }
  expect(checked).toBeGreaterThan(0);
  await expect(page.locator('.katex-error')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  if(number===7)await info.attach('numbered-evidence-tutorial',{body:await page.screenshot(),contentType:'image/png'});
  expect(errors).toEqual([]);
 });
}

test('concise tutorials have linked contents and keyboard access to optional explanations',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/start.html#current');
 await expect(page.locator('#learning-mode,[data-learning-controls]')).toHaveCount(0);
 const current=page.locator('section[aria-labelledby="current"]');
 await expect(page.locator('textarea,[data-learning-hint],#guide-chapter')).toHaveCount(0);
 await expect(current.locator('[data-learning-explanation]')).not.toHaveAttribute('open','');
 const explanation=current.locator('[data-learning-explanation] summary');
 await explanation.focus();await explanation.press('Enter');
 await expect(current.locator('[data-learning-explanation]')).toHaveAttribute('open','');
 await explanation.press('Enter');
 await expect(current.locator('[data-learning-explanation]')).not.toHaveAttribute('open','');
 await page.locator('.guide-contents a[href="#collection"]').click();
 await expect(page).toHaveURL(/#collection$/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 await info.attach('single-tutorial-flow',{body:await page.screenshot(),contentType:'image/png'});
 expect(errors).toEqual([]);
});

test('documentation index omits investigations and loads local typography without mobile overflow',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
 for(const name of ['learn']){
  await page.goto(`/${name}.html`);await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('a[href^="/learn-"]')).toHaveCount(0);
  await expect(page.locator('main section')).toHaveCount(2);
  await expect(page.locator('#project-route, #project-practice')).toHaveCount(0);
  const tasks=page.getByRole('region',{name:'Choose a task',exact:true});
  await expect(tasks).toBeVisible();
  expect(await page.evaluate(async()=>{
   const body=await document.fonts.load('400 16px Commissioner'),heading=await document.fonts.load('500 28px Literata');
   return {body:body.some(face=>face.status==='loaded'),heading:heading.some(face=>face.status==='loaded'),computedBody:getComputedStyle(document.body).fontFamily,computedHeading:getComputedStyle(document.querySelector('h1')!).fontFamily};
  })).toMatchObject({body:true,heading:true,computedBody:'Commissioner, sans-serif',computedHeading:'Literata, serif'});
  await expect(page.locator('#learning-mode,[data-learning-controls]')).toHaveCount(0);
  await tasks.scrollIntoViewIfNeeded();
  await expect(tasks).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 }
 await info.attach('documentation-index',{body:await page.screenshot(),contentType:'image/png'});
 expect(errors).toEqual([]);
});

test('local tutorial diagrams explain their cases and remain usable with reduced motion on desktop and phone',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const route of ['/start.html','/guide.html','/tutorial-03.html','/tutorial-04.html','/tutorial-05.html','/tutorial-06.html','/tutorial-07.html']){
  await page.goto(route);await expect(page.locator('#reader-status')).toBeEmpty();
  if(route==='/start.html')await page.locator('#exercises > summary').click();
  for(const figure of await page.locator('[data-concept-example]').all()){
   await expect(figure).toHaveAttribute('data-motion','paused');
   const choices=figure.locator('[data-concept-select]');
   for(let i=0;i<await choices.count();i++){
    await choices.nth(i).click();await expect(choices.nth(i)).toHaveAttribute('aria-pressed','true');
    await expect(figure.locator('[data-concept-panel]:not([hidden])')).toHaveCount(1);
    await expect(figure.locator('[data-concept-reading]')).not.toBeEmpty();
   }
   const motion=figure.locator('[data-concept-motion]');
   if(await motion.count()&&await motion.isVisible()){
    expect((await motion.boundingBox())?.height??0).toBeGreaterThanOrEqual(44);
    await motion.click();await expect(figure).toHaveAttribute('data-motion','running');
    await motion.click();await expect(figure).toHaveAttribute('data-motion','paused');
   }
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  await expect(page.locator('.katex-error')).toHaveCount(0);
 }
 await page.goto('/start.html#current');
 const spin=page.locator('[data-concept-example="spin"]');await spin.getByRole('button',{name:'Power off at 2',exact:true}).click();
 await expect(spin.locator('[data-concept-reading]')).toContainText('without changing its total');
 await info.attach('spin-reference',{body:await spin.screenshot(),contentType:'image/png'});
 await page.goto('/tutorial-03.html#limits');
 const magnetic=page.locator('[data-concept-example="magnetic"]');await magnetic.getByRole('button',{name:'B ×2',exact:true}).click();
 await expect(magnetic.locator('[data-concept-reading]')).toContainText('0.25');
 await info.attach('fixed-torque-reference',{body:await magnetic.screenshot(),contentType:'image/png'});
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);expect(errors).toEqual([]);
});

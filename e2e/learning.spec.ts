import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {mountBrowserFixture} from './browser-modules.js';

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
 await expect(radius).toBeEnabled();await radius.press('Home');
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

test('all seven tutorials render independently with readable diagrams, math and mobile navigation',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 for(const [number,route]of [[1,'/start.html'],[2,'/guide.html'],[3,'/tutorial-03.html'],[4,'/tutorial-04.html'],[5,'/tutorial-05.html'],[6,'/tutorial-06.html'],[7,'/tutorial-07.html']] as const){
  await page.goto(route);await expect(page.locator('h1')).toContainText(`Tutorial ${number}`);
  await expect(page.locator('figure svg')).not.toHaveCount(0);
  await expect(page.locator('.katex-error')).toHaveCount(0);
  if(route==='/tutorial-07.html'){
   const core=page.getByRole('heading',{name:'Why does the source use a beam?',exact:true});
   const deep=page.getByRole('heading',{name:'Which target uncertainty controls the operating conclusion?',exact:true,includeHidden:true});
   await page.getByRole('button',{name:'Core tutorial only',exact:true}).click();
   await expect(core).toBeVisible();await expect(deep).toBeHidden();
   await page.getByRole('button',{name:'Show graduate deep dives',exact:true}).click();await expect(deep).toBeVisible();
  }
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
 }
 await info.attach('numbered-evidence-tutorial',{body:await page.screenshot(),contentType:'image/png'});expect(errors).toEqual([]);
});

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
   const body=await document.fonts.load('400 16px "Space Grotesk"'),heading=await document.fonts.load('400 28px Michroma');
   return {body:body.some(face=>face.status==='loaded'),heading:heading.some(face=>face.status==='loaded'),computedBody:getComputedStyle(document.body).fontFamily,computedHeading:getComputedStyle(document.querySelector('h1')!).fontFamily};
  })).toMatchObject({body:true,heading:true,computedBody:'"Space Grotesk", sans-serif',computedHeading:'Michroma, "Space Grotesk", sans-serif'});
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

test('tutorial examples preserve selected state, conserved sampling and manual playback',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/guide.html');
 const sample=page.locator('[data-sample-example]');
 const sampleCount=page.getByRole('slider',{name:'Atoms collected in example sample',exact:true});
 await sampleCount.fill('100');
 await expect(sample.locator('[data-sample-purity]')).toContainText('10 / 100');
 await expect(sample.locator('[data-sample-recovery]')).toContainText('10 / 76');
 await sample.getByRole('button',{name:'Replay',exact:true}).click();
 await expect(sampleCount).toHaveValue('0');
 await sample.getByRole('button',{name:'Pause collection',exact:true}).click();
 await sampleCount.fill('100');
 await page.locator('h1').scrollIntoViewIfNeeded();
 await sampleCount.scrollIntoViewIfNeeded();
 await expect(sampleCount).toHaveValue('100');
 await expect(sample.getByRole('button',{name:'Replay collection',exact:true})).toBeVisible();
 const force=page.locator('[data-turning-example]');
 const progress=force.getByRole('slider',{name:'Force explanation progress',exact:true});
 for(const choice of await force.getByRole('group',{name:'From motion to density'}).getByRole('button').all()){
  await choice.click();await expect(progress).toHaveValue('0');
  await progress.fill('100');await expect(force.getByRole('button',{name:'Replay motion',exact:true})).toBeVisible();
 }
 // Equal-weight plotted markers must represent cylindrical inventory, not linear-radius samples.
 const markers=await page.locator('[data-density-example] .density-dot').evaluateAll(items=>items.map(item=>({
  heavy:item.classList.contains('density-heavy'),
  positions:['rest','spin','warm'].map(id=>{const style=(item as SVGElement).style;return [parseFloat(style.getPropertyValue(`--${id}-x`)),parseFloat(style.getPropertyValue(`--${id}-y`))];}),
 })));
 expect(markers).toHaveLength(96);
 for(const heavy of [false,true]){
  const points=markers.filter(point=>point.heavy===heavy);expect(points).toHaveLength(48);
  points.forEach((point,j)=>point.positions.forEach(([x,y],k)=>{
   const radiusSquared=(x*x+y*y)/90**2;
   const beta=(heavy?7.0160034366:6.0151228874)*1.66053906892e-27*[0,1500,1500][k]**2/(2*1.380649e-23*[500,500,1000][k]);
   expect(Math.abs((beta===0?radiusSquared:Math.expm1(beta*radiusSquared)/Math.expm1(beta))-(j+.5)/48)).toBeLessThan(2e-9);
  }));
 }
 await force.getByRole('button',{name:'2 Pressure',exact:true}).click();
 const pressureForces=await force.getByRole('img',{name:'Inner pressure pushes outward; higher outer pressure pushes inward',exact:true}).evaluate(image=>{
  const length=(name:string)=>{const line=image.querySelector(`[data-pressure-${name}]`)!;return Number(line.getAttribute('x2'))-Number(line.getAttribute('x1'));};
  return [length('inner'),length('outer'),length('net')];
 });
 expect(pressureForces).toEqual([36,-66,-30]);
 const temperature=page.getByRole('slider',{name:'Equilibrium temperature (K)',exact:true});
 const radius=page.getByRole('slider',{name:'Equilibrium radius (cm)',exact:true});
 await temperature.fill('1000');
 await expect(page.locator('[data-density-selected]')).toContainText('⁶Li 2.26× · ⁷Li 2.58×');
 await radius.fill('0');await expect(page.locator('[data-density-selected]')).toContainText('⁶Li 1.00× · ⁷Li 1.00×');
 await temperature.fill('250');await radius.fill('12');
 await expect(page.locator('[data-density-radius]')).toContainText('wall');
 await page.getByText('Controls & plot reference',{exact:true}).click();
 const views=page.locator('[data-view-example]'),time=views.getByRole('slider',{name:'Gas view example time (s)',exact:true});
 await time.fill('0.5');
 const markerErrors=await views.evaluate(figure=>{
  const frame=JSON.parse((figure as HTMLElement).dataset.viewValues!).frames.find((frame:{time:number})=>frame.time===.5) as {cdf:number[][]};
  return ['light','heavy'].flatMap((species,index)=>{
   const dots=Array.from(figure.querySelectorAll(`[data-view-gas] .view-${species}`)),cdf=frame.cdf[index];
   return dots.map((dot,i)=>{
    const r2=((Number(dot.getAttribute('cx'))-160)**2+(Number(dot.getAttribute('cy'))-140)**2)/105**2;
    const position=r2*(cdf.length-1),cell=Math.floor(position);
    return Math.abs(cdf[cell]+(position-cell)*(cdf[cell+1]-cdf[cell])-(i+.5)/dots.length);
   });
  });
 });
 expect(markerErrors).toHaveLength(80);expect(Math.max(...markerErrors)).toBeLessThan(1e-12);
 const speeds=await views.locator('[data-view-speeds]').innerText();
 await views.getByRole('button',{name:'Coupled spin-up',exact:true}).click();
 await expect(time).toHaveValue('0.5');await expect(views.locator('[data-view-speeds]')).toHaveText(speeds);
 await views.getByRole('button',{name:'Equilibrium reference',exact:true}).click();await expect(time).toBeDisabled();
 await views.getByRole('button',{name:'Coupled separation',exact:true}).click();await expect(time).toHaveValue('0.5');await expect(time).toBeEnabled();
 await time.fill('1');await expect(views.getByRole('button',{name:'Replay example',exact:true})).toBeVisible();
 await views.getByRole('button',{name:'Flow · reference',exact:true}).click();await expect(views.getByRole('button',{name:'Play example',exact:true})).toBeVisible();
 await page.goto('/tutorial-05.html');
 const plant=page.locator('[data-plant-cycle]'),previous=plant.getByRole('button',{name:'Previous',exact:true});
 await expect(previous).toBeDisabled();
 for(let i=0;i<6;i++)await plant.getByRole('button',{name:/^Next:/}).click();
 await expect(plant.locator('[data-plant-position]')).toContainText('7 of 7');
 await expect(plant.getByRole('button',{name:'End of sequence',exact:true})).toBeDisabled();
 for(let i=0;i<6;i++)await previous.click();await expect(previous).toBeDisabled();
 const extraction=page.locator('[data-tritium-extraction]');
 await extraction.getByRole('button',{name:'Liquid lead–lithium',exact:true}).click();
 await expect(extraction.locator('[data-extraction-retained]')).toHaveText('Liquid goes back');
 await extraction.getByRole('button',{name:'Ceramic breeder',exact:true}).click();
 await expect(extraction.locator('[data-extraction-retained]')).toHaveText('Stays in blanket');
});


test('reader messages accept only the current parent request and preserve native navigation',async({page})=>{
 await mountBrowserFixture(page,'e2e/browser-fixtures/reader-protocol.ts');
 await page.evaluate(()=>AtomBrowserFixture.modules.fixture.checkInactiveDefaults());
 const embedded=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.checkReaderProtocol());
 expect(embedded.emailTarget).toBe('');
 expect(await page.evaluate(()=>AtomBrowserFixture.modules.fixture.standaloneCitation())).toEqual({target:'',rel:'noreferrer'});
 const openerURL=page.url(),popupPromise=page.waitForEvent('popup');
 await page.evaluate(()=>window.open('/guide.html','mass-spinner-start'));
 const reader=await popupPromise;await reader.waitForLoadState();
 await reader.evaluate(()=>{sessionStorage.setItem('mass-spinner:reader-simulator','old-global-window');sessionStorage.setItem('mass-spinner:reader-capability','previous-token');});
 await reader.keyboard.press('Escape');await expect(reader).toHaveURL(/guide\.html$/);
 const action=reader.locator('[data-guide-action="spin"]').first();
 const destination=new URL((await action.getAttribute('href'))!,reader.url());
 await reader.route('**/marathon.html?*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Simulator destination</title>'}));
 await action.click();await expect(reader).toHaveURL(destination.href);
 await expect(page).toHaveURL(openerURL);expect(page.context().pages()).toHaveLength(2);await reader.close();
});

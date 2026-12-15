import {openAntaresComponent} from './antares-course.js';
import {selectTransportRecord} from './antares-record-ready.js';
import {test,expect} from '@playwright/test';
test('reactor components connect the selected hardware to physical roles and worked models',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/antares-reactor.html');
 for(const [id,name] of [['core','Graphite core and TRISO fuel'],['drums','Reactivity control drums'],['pipes','Sodium heat pipes'],['exchanger','Primary heat exchanger'],['cycle','Nitrogen power conversion'],['power','Power management'],['shield','Shielding and cradle']]){
  await openAntaresComponent(page,id);await expect(page.locator('#lesson-title')).toHaveText(name);
  await expect(page.locator('#purpose')).not.toBeEmpty();await expect(page.locator('#material')).not.toBeEmpty();
 }
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.locator('#worked-models>summary').click();
 await expect(page.locator('#worked-models')).toContainText('ṁ = Q/hfg');
 await expect(page.locator('#save-case,#lesson-input')).toHaveCount(0);
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.locator('#exploded').check();await page.locator('#cutaway').uncheck();await page.locator('#home').click();await page.locator('#antares-scene').focus();await page.keyboard.press('ArrowLeft');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
});
test('explanatory playback selects the corresponding component and pauses',async({page})=>{
 await page.goto('/antares-reactor.html');await openAntaresComponent(page,'drums');
 await page.locator('#flow-position').fill('0.5');await expect(page.locator('#flow-title')).toHaveText('Heat the nitrogen');await expect(page.locator('#reactor-component')).toHaveValue('exchanger');
 await page.locator('#flow-play').click();
 // Allow the software WebGL renderer to finish its initial frames before checking progress.
 await expect.poll(async()=>Number(await page.locator('#flow-position').inputValue()),{timeout:30_000}).toBeGreaterThan(.5);
 await page.locator('#flow-play').click();const paused=await page.locator('#flow-position').inputValue();await openAntaresComponent(page,'pipes');await expect(page.locator('#flow-position')).toHaveValue(paused);
});

test('atomic playback advances and pauses while render callbacks are stopped',async({page})=>{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
 await page.goto('/antares-materials.html#material-heat-flow');
 await selectTransportRecord(page,'l12extended','antares-sic-transport-l12-480ps.json');
 await expect(page.locator('#open-atoms')).toBeEnabled();
 await page.getByRole('tab',{name:'Controls',exact:true}).click();await page.locator('#open-atoms').click();await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.locator('#atomic-play').click();
 await expect.poll(async()=>Number(await page.locator('#atomic-position').inputValue())).toBeGreaterThan(1);
 await page.locator('#atomic-play').click();
 const paused=await page.locator('#atomic-position').inputValue();
 await page.waitForTimeout(300);
 await expect(page.locator('#atomic-position')).toHaveValue(paused);
});

test('static vacancy lesson shows actual configurations and keeps transport claims separate',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/antares-materials.html#material-heat-flow');
 await page.locator('#material-vacancy-appendix>summary').click();
 await page.locator('#vacancy-state:enabled').waitFor();
 await expect(page.locator('#vacancy-status')).toContainText('1000 atoms');
 const structure=(await page.getByLabel('Static SiC structure. Drag to orbit. Use arrow keys to turn and plus or minus to zoom.',{exact:true}).boundingBox())!,inspector=(await page.getByRole('complementary',{name:'Machine inspector'}).boundingBox())!;
 expect(structure.x).toBeGreaterThanOrEqual(inspector.x);expect(structure.x+structure.width).toBeLessThanOrEqual(inspector.x+inspector.width);
 await expect(page.locator('#vacancy-checks')).toContainText('8 of 8');
 await page.locator('#vacancy-state').selectOption('initial');
 await expect(page.locator('#vacancy-status')).toContainText('999 atoms · initial vacancy');
 await page.locator('#vacancy-state').selectOption('relaxed');
 await expect(page.locator('#vacancy-status')).toContainText('relaxed vacancy');
 await expect(page.locator('#vacancy-energy')).toContainText('1.904640 eV');
 await page.locator('#vacancy-species').selectOption('1');
 await expect(page.locator('#vacancy-energy')).toContainText('4.555047 eV');
 await page.locator('#vacancy-lesson summary').click();
 await expect(page.locator('#vacancy-terms')).toContainText('= 4.555047 eV');
 await expect(page.locator('#vacancy-reference')).toContainText('μ(removed Si) = [μ(SiC) + μ(Si, bulk) − μ(C, bulk)] / 2');
 await page.locator('#vacancy-species').selectOption('0');
 await expect(page.locator('#vacancy-terms')).toContainText('= 1.904640 eV');
 await expect(page.locator('#vacancy-reference')).toContainText('μ(removed C) = [μ(SiC) − μ(Si, bulk) + μ(C, bulk)] / 2');
 await page.locator('#vacancy-lesson details').screenshot({path:`output/antares/vacancy-energy-terms-${test.info().project.name}.png`,scale:'css'});
 await page.locator('#vacancy-lesson summary').click();
 await expect(page.locator('#vacancy-status')).toContainText('Static defect structures and formation energies.');
 await page.locator('#vacancy-cutaway').uncheck();
 await page.locator('#vacancy-cutaway').check();
 await page.locator('#vacancy-canvas').focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('+');
 await page.locator('#vacancy-home').click();
 await page.locator('#vacancy-lesson').screenshot({path:`output/antares/static-vacancy-${test.info().project.name}.png`,scale:'css'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});


test('missing static vacancy data leaves the result unavailable',async({page})=>{
 await page.route('**/data/antares-sic-vacancies.json',route=>route.fulfill({status:404,body:'missing'}));
 await page.goto('/antares-materials.html#material-heat-flow');
 await page.locator('#material-vacancy-appendix>summary').click();
 await expect(page.locator('#vacancy-status')).toContainText('No vacancy result is shown');
 await expect(page.locator('#vacancy-species')).toBeDisabled();
 await expect(page.locator('#vacancy-state')).toBeDisabled();
 await expect(page.locator('#vacancy-energy')).toBeEmpty();
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await expect(page.locator('#graphics-status')).toHaveText('Drag to orbit · select a component');
});

test('material evidence distinguishes source sampling and transport methods',async({page})=>{
 await page.goto('/antares-materials.html#material-heat-flow');
 const evidence=page.locator('#material-evidence');
 await evidence.locator('summary').click();
 await expect(evidence).toContainText('at least 9.6 ns per calculation');
 await expect(evidence).toContainText('at least 20 independent calculations');
 await expect(evidence).toContainText('without imposed hot and cold reservoirs');
 await expect(evidence).toContainText('does not replace independent calculations');
 await expect(evidence.locator('table')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('completed carbon vacancy transport and atoms retain their own identity',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares-materials.html#material-heat-flow');
 await expect(page.locator('#transport-select')).toBeEnabled();
 await selectTransportRecord(page,'l12vacancy1920','antares-sic-transport-l12-carbon-vacancy-1920ps.json');
 await expect(page.locator('#transport-parameters')).toContainText('863 atoms');
 await expect(page.locator('#transport-time')).toContainText('1,920 ps');
 await expect(page.locator('#transport-diagnostic')).toContainText('4.386 W/(m K)');
 await expect(page.locator('#transport-material-scope')).toContainText('one carbon vacancy');
 await expect(page.locator('#transport-material-scope')).not.toContainText('no vacancies');
 await expect(page.locator('#transport-verdict')).toContainText('local screens passed');
 await page.getByRole('tab',{name:'Controls',exact:true}).click();await page.locator('#open-atoms').click();await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(page.locator('#atomic-status')).toContainText('863 atoms');
 await expect(page.locator('#atomic-status')).toContainText('1,920 ps');
 await expect(page.locator('#atomic-context')).toContainText('Complete 1920 ps carbon-vacancy record');
 await expect(page.locator('#atomic-context')).toContainText('432 silicon atoms and 431 carbon atoms');
 await expect(page.locator('#atomic-notice')).toContainText('Snapshots every 12 ps');
 await expect(page.locator('#atomic-download')).toHaveAttribute('href','/data/antares-sic-transport-l12-carbon-vacancy-1920ps-atoms.json');
 await page.locator('#atomic-position').fill('160');
 await page.locator('#atomic-position').dispatchEvent('input');
 await expect(page.locator('#atomic-time')).toContainText('snapshot 161 of 161');
 await page.locator('.visual').screenshot({path:`output/antares/vacancy-transport-${test.info().project.name}.png`});
 await page.locator('[data-atomic-record=transport]').click();
 await expect(page.locator('#atomic-status')).toContainText('864 atoms');
 await expect(page.locator('#atomic-context')).toContainText('Complete 480 ps reference');
 await selectTransportRecord(page,'l12final','antares-sic-transport-l12-1920ps.json');
 await expect(page.locator('#transport-material-scope')).toContainText('no vacancies');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('vacancy comparison links raw evidence and both complete calculations',async({page,request})=>{
 const response=await request.get('/data/antares-sic-vacancy-transport-comparison-1920ps.json');
 expect(response.ok()).toBe(true);
 const report=await response.json();
 expect(report.records.map((record:{atoms:number})=>record.atoms)).toEqual([864,863]);
 expect(report.records.every((record:{failed_local_checks:string[]})=>record.failed_local_checks.length===0)).toBe(true);
 expect(report.relative_change).toBeCloseTo(.037651669870346405,12);
 await page.goto('/antares-materials.html#material-heat-flow');
 const comparison=page.locator('#transport-vacancy-comparison');
 await comparison.locator('summary').click();
 await expect(comparison).toContainText('3.765% above');
 await expect(comparison).toContainText('does not establish that vacancies increase conductivity');
 await expect(comparison).toContainText('not an irradiation dose');
 await page.locator('#transport-compare-vacancy').click();
 await expect(page.locator('#transport-parameters')).toContainText('863 atoms');
 await expect(page.locator('#transport-select')).toBeEnabled();
 await page.locator('#transport-compare-perfect').click();
 await expect(page.locator('#transport-parameters')).toContainText('864 atoms');
 await expect(page.locator('#transport-diagnostic')).toContainText('4.227 W/(m K)');
 await page.locator('#transport-vacancy-atoms').click();
 await expect(page.locator('#atomic-status')).toContainText('863 atoms');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('component inspection preserves the learner camera and reset remains explicit',async({page})=>{
 await page.goto('/antares-reactor.html');
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await expect(page.locator('#graphics-status')).toContainText('Drag to orbit');
 const leaders=page.locator('#label-leaders');
 await expect(leaders.locator('path').first()).toBeAttached({timeout:30_000});
 const initial=await leaders.innerHTML();
 await page.locator('#antares-scene').focus();
 for(let i=0;i<5;i++)await page.keyboard.press('ArrowLeft');
 await expect.poll(()=>leaders.innerHTML(),{timeout:30_000}).not.toBe(initial);
 // Wait for unchanged anchors across real frames before the equality assertion.
 const settle=()=>leaders.evaluate(element=>new Promise<void>((resolve,reject)=>{
  let previous=element.innerHTML,quietFrames=0,quietSince=performance.now();
  const timeout=setTimeout(()=>{cancelAnimationFrame(frame);reject(new Error('Component anchors did not stop changing across animation frames'));},30_000);
  let frame=requestAnimationFrame(function sample(now){
   const current=element.innerHTML;
   if(current!==previous){previous=current;quietFrames=0;quietSince=now;}else quietFrames++;
   if(quietFrames>=6&&now-quietSince>=600){clearTimeout(timeout);resolve();return;}
   frame=requestAnimationFrame(sample);
  });
 }));
 await settle();
 const inspected=await leaders.innerHTML();
 await openAntaresComponent(page,'core');
 await settle();
 expect(await leaders.innerHTML()).toBe(inspected);
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.getByRole('button',{name:'Reset view',exact:true}).click();
 await expect.poll(()=>leaders.innerHTML(),{timeout:30_000}).not.toBe(inspected);
});

test('thermal decision links material margin to an ideal work bound',async({page})=>{
 await page.goto('/antares-materials.html#material-decision');
 await expect(page.locator('#thermal-result')).toContainText('Margin: 200.0 K');
 await page.locator('#thermal-predict').selectOption('cooler');
 await expect(page.locator('#thermal-feedback')).toContainText('margin falls');
 await page.locator('#thermal-hot').fill('1100');await page.locator('#thermal-hot').dispatchEvent('input');
 await expect(page.locator('#thermal-result')).toContainText('illustrative limit exceeded');
 await expect(page.locator('#thermal-fuel-svg')).toHaveText('1200.0 K');
 await page.locator('#thermal-hot').fill('900');await page.locator('#thermal-hot').dispatchEvent('input');
 await page.locator('#thermal-k').fill('100');await page.locator('#thermal-k').dispatchEvent('input');
 await expect(page.locator('#thermal-result')).toContainText('Margin: 150.0 K');
 await expect(page.locator('#thermal-work-svg')).toHaveText('Work ≤ 33.33 kW');
 await page.locator('#thermal-transfer').selectOption('drop');
 await expect(page.locator('#thermal-transfer-feedback')).toContainText('Correct');
 await page.locator('#thermal-tradeoff').screenshot({path:`output/antares/thermal-${test.info().project.name}.png`,scale:'css'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

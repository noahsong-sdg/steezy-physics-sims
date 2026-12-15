import {test,expect} from '@playwright/test';
test('graduate beam study links dimensional controls, calculated figures, derivations and raw export',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/antares-accelerator.html#graduate-beam-study');
 await expect(page.locator('#beam-summary')).toContainText('Transmission');
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByText('Scope & Trust',{exact:true}).click();
 await expect(page.locator('#beam-reference')).toContainText('numerically verified');
 await info.attach('graduate-beam-workspace',{body:await page.screenshot(),contentType:'image/png'});
 const before=await page.locator('#beam-envelope').innerHTML();
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.locator('#beam-gradient').fill('12');await expect(page.locator('#beam-envelope')).not.toHaveJSProperty('innerHTML',before);
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.locator('[data-antares-derivation="beam-map"]').click();await expect(page.getByRole('dialog')).toContainText('Solve the hard-edge');await page.getByRole('button',{name:'Close derivation'}).click();
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.getByText('Beam distribution, errors, and numerical resolution',{exact:true}).click();await page.locator('#beam-beta').fill('0.5');await page.locator('#beam-alpha').fill('0.5');await page.locator('#beam-offset').fill('0.5');
 await page.locator('#beam-aperture').fill('0.2');await expect(page.locator('#beam-canvas')).not.toHaveAttribute('data-losses','0');
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.locator('#beam-decision').fill('The narrow aperture loses particles; increase the aperture and test alignment errors before selecting a magnet.');
 const downloaded=page.waitForEvent('download');await page.locator('#beam-export').click();const download=await downloaded;
 const fs=await import('node:fs/promises');const record=JSON.parse(await fs.readFile((await download.path())!,'utf8'));
 expect(record.result.initial).toHaveLength(512);expect(record.result.losses.length).toBeGreaterThan(0);expect(record.model).toBe('linear-hard-edge-v1');expect(record.reference.status).toBe('numerically verified');expect(record.source).toMatch(/^[a-f0-9]{40}$/);
 const {createHash}=await import('node:crypto');expect(record.referenceEvidence.sha256).toBe(createHash('sha256').update(await fs.readFile('web-assets/beam-reference.json')).digest('hex'));
 expect(record.producingCode.schemaVersion).toBe(1);expect(record.producingCode.sourceHash).toMatch(/^[a-f0-9]{64}$/);expect(record.producingCode.sourceFiles['src/studies/antares/beam-transport.ts']).toMatch(/^[a-f0-9]{64}$/);
 expect(record.result.parameters.beta).toBe(.5);expect(record.result.parameters.offset).toBe(.0005);expect(record.pairedComparison).toHaveLength(4);expect(record.comparison[0].setting.gradient).toBe(8);expect(record.comparison[1].setting.gradient).toBe(12);
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.locator('#beam-gradient').fill('');await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByRole('alert')).toContainText('Calculation paused');
 await page.locator('#beam-gradient').fill('8');await expect(page.locator('#beam-error')).toBeEmpty();
 // Saving A replaces its cached runs; subsequent B edits must retain that saved population.
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByRole('button',{name:'Keep current inputs as setting A'}).click();
 await page.getByRole('tab',{name:'Controls',exact:true}).click();
 await page.locator('#beam-gradient').fill('10');
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 const savedDownload=page.waitForEvent('download');await page.locator('#beam-export').click();
 const saved=JSON.parse(await fs.readFile((await (await savedDownload).path())!,'utf8'));
 expect(saved.comparison[0].setting.gradient).toBe(8);expect(saved.comparison[1].setting.gradient).toBe(10);
 expect(saved.comparison[0].runs).not.toEqual(record.comparison[0].runs);
 expect(saved.result.parameters.gradient).toBe(10);expect(saved.pairedComparison).toHaveLength(4);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
});

import {loadBrowserModules} from './browser-modules.js';
import {readFileSync} from 'node:fs';
import type {Page} from '@playwright/test';
const beamDocument=readFileSync(new URL('../src/studies/marathon/page.html',import.meta.url),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
async function beamFixture(page:Page,options:{inactive?:boolean;deferred?:boolean;source?:boolean;coalesced?:boolean}={}){await loadBrowserModules(page,{beam:'e2e/browser-fixtures/beam-contracts.ts'},beamDocument);await page.evaluate(options=>AtomBrowserFixture.modules.beam.mount(options),options);}
const beamState=(page:Page)=>page.evaluate(()=>AtomBrowserFixture.modules.beam.state());
const beamAccepted=(page:Page)=>expect.poll(async()=>(await beamState(page)).phase).toBe('accepted');

test('source activation restores final controls without eager calculation or target worker work',async({page})=>{
 await beamFixture(page,{inactive:true,source:true});expect((await beamState(page)).sources).toEqual([]);await expect(page.locator('#export-fusion')).toBeDisabled();await page.locator('#fusion-beamEnergyKeV').fill('120');await page.locator('#fusion-beamCurrentA').fill('-1');expect((await beamState(page)).sources).toEqual([]);
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.active(true));expect((await beamState(page)).sources).toMatchObject([{beamEnergyKeV:120,beamCurrentA:.1}]);await page.evaluate(()=>AtomBrowserFixture.modules.beam.active(true));expect((await beamState(page)).sources).toHaveLength(1);
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.active(false));await page.locator('#fusion-beamEnergyKeV').fill('140');expect((await beamState(page)).sources).toHaveLength(1);await page.evaluate(()=>AtomBrowserFixture.modules.beam.active(true));expect((await beamState(page)).sources[1].beamEnergyKeV).toBe(140);
 await beamFixture(page,{inactive:true,deferred:true});await page.locator('#fusion-stopping-model').selectOption('geant4-bragg');await page.locator('#fusion-beamEnergyKeV').fill('180');expect(await beamState(page)).toMatchObject({sources:[],requests:[]});
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.active(true));await expect.poll(async()=>(await beamState(page)).requests.length).toBe(1);expect((await beamState(page)).requests[0].source.beamEnergyKeV).toBe(180);
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.active(false));expect((await beamState(page)).requests[0].aborted).toBe(true);await page.locator('#fusion-beamEnergyKeV').fill('200');expect((await beamState(page)).requests).toHaveLength(1);await page.evaluate(()=>AtomBrowserFixture.modules.beam.active(true));await expect.poll(async()=>(await beamState(page)).requests.length).toBe(2);expect((await beamState(page)).requests[1].source.beamEnergyKeV).toBe(200);
});

test('source input tasks coalesce into one frame and explicit updates cancel deferred calculations',async({page})=>{
 await beamFixture(page,{source:true,coalesced:true});await page.locator('#fusion-beamEnergyKeV').fill('120');await page.locator('#fusion-beamCurrentA').fill('-1');expect(await beamState(page)).toMatchObject({frameCount:1});expect((await beamState(page)).sources).toHaveLength(1);await expect(page.locator('#export-fusion')).toBeDisabled();
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.flush());expect((await beamState(page)).sources[1]).toMatchObject({beamEnergyKeV:120,beamCurrentA:.1});
 await page.locator('#fusion-beamEnergyKeV').fill('160');await page.evaluate(()=>{AtomBrowserFixture.modules.beam.active(false);AtomBrowserFixture.modules.beam.flush();});expect((await beamState(page)).sources).toHaveLength(2);expect((await beamState(page)).frameCount).toBe(0);
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.active(true));expect((await beamState(page)).sources[2].beamEnergyKeV).toBe(160);await page.locator('#fusion-beamEnergyKeV').fill('180');expect((await beamState(page)).frameCount).toBe(1);await page.evaluate(()=>{AtomBrowserFixture.modules.beam.sourceUpdate();AtomBrowserFixture.modules.beam.flush();});expect((await beamState(page)).sources).toHaveLength(4);expect((await beamState(page)).sources[3].beamEnergyKeV).toBe(180);
});

test('beam orchestration owns one exposure and passes accepted selected-time source to neutron diagnostics',async({page})=>{
 await beamFixture(page,{deferred:true});expect(await beamState(page)).toMatchObject({exposureCount:1,exposureOwned:true});await page.locator('#fusion-stopping-model').selectOption('linear');expect((await beamState(page)).target).toBeNull();await page.getByRole('button',{name:'Use material model',exact:true}).click();await expect.poll(async()=>(await beamState(page)).requests.length).toBe(1);await page.evaluate(()=>AtomBrowserFixture.modules.beam.complete(0));await beamAccepted(page);let state=await beamState(page);expect(state.source.stoppingModel).toBe('geant4-bragg');expect(state.states.at(-1).state.neutronRateS).toBeGreaterThan(0);expect(state.neutrons.config.sourceRateS).toBe(state.states.at(-1).state.neutronRateS);expect(state.neutrons.config.sourceEnergyMeV).toBe(state.states.at(-1).state.neutronMeanEnergyMeV);expect(state.displayed.status).toBe('ready');expect(state.displayed.snapshot.domain.beamAreaM2).toBe(state.source.beamAreaM2);const film=state.displayed.snapshot.fields.find((field:any)=>field.id==='temperature-film');expect(film.values).toHaveLength(4);expect(film.values[0]).toBe(state.target.history[0].temperatureK[0]);
 await page.getByRole('slider',{name:'Time',exact:true}).press('End');state=await beamState(page);expect(state.states.at(-1).state.beamOn).toBe(false);expect(Object.values(state.neutrons.rates).every(value=>value===0)).toBe(true);expect(state.displayed.snapshot.timeS).toBe(2);
 const accepted=state.target,neutrons=state.neutrons,displayed=state.displayed;await page.getByRole('slider',{name:/^D replacement probability/}).fill('.5');state=await beamState(page);expect(state.target).toEqual(accepted);expect(state.neutrons).toEqual(neutrons);expect(state.displayed).toEqual(displayed);expect(state.phase).toBe('pending');await expect(page.locator('#coupled-export')).toBeDisabled();await expect.poll(async()=>(await beamState(page)).requests.length).toBe(2);await page.evaluate(()=>AtomBrowserFixture.modules.beam.complete(1));await beamAccepted(page);expect((await beamState(page)).target.config.replacementProbability).toBe(.5);
});

test('invalid beam or material work clears dependent state and recovery respects current controls',async({page})=>{
 await beamFixture(page);await page.locator('#fusion-stopping-model').selectOption('geant4-bragg');await beamAccepted(page);
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.failure(true));await page.getByRole('slider',{name:/^D replacement probability/}).fill('.5');await expect.poll(async()=>(await beamState(page)).phase).toBe('invalid');expect((await beamState(page)).states.at(-1)).toBeNull();expect((await beamState(page)).sources.at(-1)).not.toBeNull();
 await page.locator('#fusion-stopping-model').selectOption('linear');expect((await beamState(page)).source.stoppingModel).toBe('linear');await page.evaluate(()=>AtomBrowserFixture.modules.beam.failure(false));await page.locator('#fusion-stopping-model').selectOption('geant4-bragg');await beamAccepted(page);
 await page.locator('#fusion-beamEnergyKeV').fill('20');await page.locator('#fusion-materialColumnM2').fill('23');expect(await beamState(page)).toMatchObject({target:null,neutrons:null,displayed:null});await expect(page.locator('#coupled-export')).toBeDisabled();await expect(page.locator('#export-fusion')).toBeDisabled();
 await page.locator('#fusion-beamEnergyKeV').fill('100');await page.locator('#fusion-materialColumnM2').fill('21');await beamAccepted(page);let state=await beamState(page);expect(state.target).not.toBeNull();expect(state.neutrons).not.toBeNull();const target=state.target,source=state.source;
 await page.getByRole('slider',{name:/^Absorption coefficient Σₐ/}).fill('10');expect((await beamState(page)).neutrons).toBeNull();expect((await beamState(page)).target).toEqual(target);expect((await beamState(page)).source).toEqual(source);await page.getByRole('slider',{name:/^Total coefficient Σₜ/}).fill('20');expect((await beamState(page)).neutrons).not.toBeNull();
});

test('precision drafts stay local while exact commits supersede target work atomically',async({page})=>{
 await beamFixture(page,{deferred:true});await page.locator('#fusion-stopping-model').selectOption('geant4-bragg');await expect.poll(async()=>(await beamState(page)).requests.length).toBe(1);await page.evaluate(()=>AtomBrowserFixture.modules.beam.complete(0));await beamAccepted(page);const accepted=await beamState(page);
 await page.getByRole('button',{name:'Set the exact value of D replacement probability',exact:true}).click();const draft=page.getByRole('spinbutton',{name:/^D replacement probability/});await draft.fill('');expect((await beamState(page)).phase).toBe('accepted');await draft.fill('-1');await page.getByRole('button',{name:'Apply D replacement probability',exact:true}).click();await expect(draft).toHaveAttribute('aria-invalid','true');expect((await beamState(page)).requests).toHaveLength(1);
 await draft.fill('.123456');await page.getByRole('button',{name:'Apply D replacement probability',exact:true}).click();expect((await beamState(page)).target).toEqual(accepted.target);await expect.poll(async()=>(await beamState(page)).requests.length).toBe(2);expect((await beamState(page)).requests[1].config.replacementProbability).toBe(.123456);
 await page.getByRole('button',{name:'Set the exact value of D⁺ laboratory energy',exact:true}).click();await page.getByRole('spinbutton',{name:'D⁺ laboratory energy (keV)',exact:true}).fill('123.456');await page.getByRole('button',{name:'Apply D⁺ laboratory energy',exact:true}).click();await expect.poll(async()=>(await beamState(page)).requests.length).toBe(3);expect((await beamState(page)).requests[1].aborted).toBe(true);expect((await beamState(page)).requests[2].source.beamEnergyKeV).toBe(123.456);
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.complete(1));expect((await beamState(page)).phase).toBe('pending');expect((await beamState(page)).displayed).toEqual(accepted.displayed);await page.evaluate(()=>AtomBrowserFixture.modules.beam.complete(2));await beamAccepted(page);expect((await beamState(page)).states.at(-1).source.beamEnergyKeV).toBe(123.456);
});

test('an uncommitted precision draft does not register as target input while actual invalid solver inputs clear all dependents',async({page})=>{
 await beamFixture(page);await beamAccepted(page);await page.getByRole('button',{name:'Set the exact value of D replacement probability',exact:true}).click();await page.getByRole('spinbutton',{name:'D replacement probability',exact:true}).fill('');
 await page.getByRole('slider',{name:/^D replacement probability/}).fill('.25');await beamAccepted(page);expect((await beamState(page)).target.config.replacementProbability).toBe(.25);
 await page.evaluate(()=>AtomBrowserFixture.modules.beam.invalidTarget());expect(await beamState(page)).toMatchObject({phase:'invalid',target:null,neutrons:null,displayed:null});await expect(page.locator('#coupled-export')).toBeDisabled();
});

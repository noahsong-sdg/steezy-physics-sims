import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('calculated run plays in the apparatus and exports the same states for Blender',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{
  const NativeWorker=window.Worker;(globalThis as any).targetWorkerIdentities=[];
  window.Worker=class extends NativeWorker{constructor(url:string|URL,options?:WorkerOptions){super(url,options);this.addEventListener('message',event=>{if(event.data?.kind==='coupled-target'&&event.data.result)(globalThis as any).targetWorkerIdentities.push(event.data.producingCode);});}};
 });
 await page.goto('/marathon.html?machine=source');
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 await expect(page.locator('.coupled-target')).toHaveAttribute('data-status','accepted',{timeout:30000});
 await page.getByRole('tab',{name:'View',exact:true}).click();
 const play=page.getByRole('button',{name:'Play calculated run',exact:true});
 await page.getByLabel('Run playback speed',{exact:true}).selectOption('4');
 await play.click();await expect(play).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.target-snapshot>span')).toHaveText('Beam off',{timeout:10000});
 await expect(play).toHaveAttribute('aria-pressed','false',{timeout:10000});
 await page.getByRole('tab',{name:'Plots',exact:true}).click();
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export animation data',exact:true}).click();
 const download=await pending;
 const run=JSON.parse(await readFile((await download.path())!,'utf8'));
 const actualIdentity=await page.evaluate(()=>(globalThis as any).targetWorkerIdentities.at(-1));
 expect(run.producingCode).toEqual(actualIdentity);expect(run.producingCode.sourceHash).toMatch(/^[a-f0-9]{64}$/);expect(Object.keys(run.producingCode.sourceFiles).length).toBeGreaterThan(0);
 expect(run.schemaVersion).toBe('rendered-beam-run-v2');expect(run.frames).toHaveLength(48);
 expect(run.frames.at(-1).beamMarkers).toBe(0);expect(run.frames.at(-1).neutronMarkers).toBe(0);
 expect(run.frames.at(-1).timeS).toBe(run.physicalDurationS);
 await page.getByRole('tab',{name:'View',exact:true}).click();
 await page.getByRole('button',{name:'Rewind calculated run',exact:true}).click();
 await expect(page.locator('#coupled-time')).toHaveValue('0');
 expect(await page.locator('.target-run-controls').evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);
 expect(errors).toEqual([]);
});

import {loadBrowserModules} from './browser-modules.js';
const targetState=(page:import('@playwright/test').Page)=>page.evaluate(()=>AtomBrowserFixture.modules.target.state());
async function targetFixture(page:import('@playwright/test').Page,options:{deferred?:boolean;failFirst?:boolean;recorded?:string}={}){
 await loadBrowserModules(page,{target:'e2e/browser-fixtures/target-contracts.ts'});
 await page.evaluate(options=>AtomBrowserFixture.modules.target.mount(options),options);
}
async function acceptedTarget(page:import('@playwright/test').Page){await expect.poll(async()=>(await targetState(page)).phase).toBe('accepted');}
async function targetDownload(page:import('@playwright/test').Page){const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export',exact:true}).click();const download=await pending;return JSON.parse(await readFile((await download.path())!,'utf8'));}

test('target material admission, invalidation and recovery retain the independent reference controls',async({page})=>{
 await targetFixture(page);await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.01,false));
 await expect(page.getByRole('button',{name:'Use material model',exact:true})).toBeVisible();await page.getByRole('button',{name:'Use material model',exact:true}).click();expect(await targetState(page)).toMatchObject({phase:'invalid',materialActions:1,referenceAttached:true,result:null});
 await page.evaluate(()=>AtomBrowserFixture.modules.target.update());await acceptedTarget(page);expect((await targetState(page)).referenceAttached).toBe(true);
 await page.evaluate(()=>AtomBrowserFixture.modules.target.invalidate());expect(await targetState(page)).toMatchObject({phase:'invalid',result:null,latestUpdate:null});await expect(page.getByRole('slider',{name:'Time',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'Export',exact:true})).toBeDisabled();
 await page.evaluate(()=>AtomBrowserFixture.modules.target.update(0));await acceptedTarget(page);expect((await targetState(page)).latestUpdate.state).toMatchObject({neutronRateS:0,beamOn:false});
});

test('target history, depth and export use the exact accepted source and selected cooldown state',async({page})=>{
 await targetFixture(page);await page.getByRole('slider',{name:'Cooldown',exact:true}).fill('1');await page.evaluate(()=>AtomBrowserFixture.modules.target.update());await acceptedTarget(page);
 const before=await targetState(page);expect(before.latestUpdate.state.neutronRateS).toBeGreaterThan(0);expect(before.latestUpdate.state.beamOn).toBe(true);
 await page.getByRole('slider',{name:'Time',exact:true}).press('End');const selected=await targetState(page);expect(selected.latestUpdate.state).toEqual(selected.result.final);expect(selected.latestUpdate.state).toMatchObject({neutronRateS:0,beamOn:false});expect(selected.latestUpdate.state.cumulativeNeutrons).toBeGreaterThan(0);
 const exported=await targetDownload(page);expect(exported.schemaVersion).toBe(1);expect(exported.source).toMatchObject({stoppingModel:'geant4-bragg',materialColumnM2:1e21});expect(exported.selectedTimeS).toBe(selected.result.final.timeS);expect(exported.config).toEqual(selected.result.config);expect(exported.final.energy).toEqual(selected.result.final.energy);expect(exported.final.atomResiduals).toEqual(selected.result.final.atomResiduals);expect(exported.assumptions).toEqual(selected.result.assumptions);expect(exported.history.length).toBeGreaterThan(1);
});

test('target observer arrays follow isotope, depth and shared-time selection without mutating source',async({page})=>{
 await targetFixture(page);await page.evaluate(()=>AtomBrowserFixture.modules.target.update());await acceptedTarget(page);
 let state=await targetState(page),source=state.plotRecords.findLast((record:any)=>record.observable==='target:source');expect(source.curves[0].y[0]).toBe(state.result.history[0].neutronRateS);
 await page.getByRole('combobox',{name:'Plot',exact:true}).selectOption('isotopes');state=await targetState(page);expect(state.plotRecords.findLast((record:any)=>record.observable==='target:isotopes').curves[0].y).toHaveLength(state.result.history.length);
 await page.getByRole('slider',{name:'Time',exact:true}).press('End');state=await targetState(page);expect(state.plotRecords.findLast((record:any)=>record.observable==='target:depth:film').curves[0].y).toEqual(state.result.final.temperatureK.slice(0,state.result.config.depthCells).map((value:number)=>value-273.15));
 await page.getByRole('combobox',{name:'Temperature',exact:true}).selectOption('assembly');state=await targetState(page);expect(state.plotRecords.findLast((record:any)=>record.observable==='target:depth:assembly').curves[0].y).toHaveLength(state.result.final.temperatureK.length);expect(state.samePlotHost).toBe(true);expect(state.sourceUnchanged).toBe(true);
});

test('target pending ownership aborts obsolete requests and cannot revive after invalidation',async({page})=>{
 await targetFixture(page,{deferred:true});await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.01));await expect.poll(async()=>(await targetState(page)).requests.length).toBe(1);
 await page.evaluate(()=>AtomBrowserFixture.modules.target.complete(0,'a'));await acceptedTarget(page);await page.evaluate(()=>AtomBrowserFixture.modules.target.remember());const accepted=await targetState(page);expect(accepted.acceptedEvents).toBe(1);
 await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.02));expect(await targetState(page)).toMatchObject({phase:'pending',sameResult:true,updates:accepted.updates});await expect(page.getByRole('button',{name:'Export',exact:true})).toBeDisabled();expect((await targetState(page)).lastStatus.snapshot.source.beamCurrentA).toBe(.01);
 await expect.poll(async()=>(await targetState(page)).requests.length).toBe(2);await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.03));await expect.poll(async()=>(await targetState(page)).requests.length).toBe(3);expect((await targetState(page)).requests[1].aborted).toBe(true);
 await page.evaluate(()=>AtomBrowserFixture.modules.target.complete(2,'b'));await acceptedTarget(page);const current=await targetState(page);await page.evaluate(()=>AtomBrowserFixture.modules.target.reject(1));expect((await targetState(page)).result).toEqual(current.result);expect((await targetState(page)).latestUpdate).toEqual(current.latestUpdate);
 const download=await targetDownload(page);expect(download.producingCode.sourceHash).toBe('b'.repeat(64));expect(download.source.beamCurrentA).toBe(.03);
 await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.04));await expect.poll(async()=>(await targetState(page)).requests.length).toBe(4);await page.evaluate(()=>{AtomBrowserFixture.modules.target.invalidSetting();AtomBrowserFixture.modules.target.complete(3,'c');});expect(await targetState(page)).toMatchObject({phase:'invalid',result:null,latestUpdate:null});expect((await targetState(page)).requests[3].aborted).toBe(true);
});

test('target worker errors retry on a new input and historical malformed provenance stays unknown',async({page})=>{
 await targetFixture(page,{failFirst:true});await page.evaluate(()=>AtomBrowserFixture.modules.target.update());await expect(page.locator('#coupled-status')).toHaveText('Target worker failed.');expect((await targetState(page)).result).toBeNull();
 await page.getByRole('slider',{name:'D replacement probability',exact:true}).fill('0.1');await acceptedTarget(page);expect((await targetState(page)).requests).toHaveLength(2);expect((await targetState(page)).result.config.replacementProbability).toBe(.1);
 await targetFixture(page,{deferred:true});await page.evaluate(()=>AtomBrowserFixture.modules.target.update());await expect.poll(async()=>(await targetState(page)).requests.length).toBe(1);await page.evaluate(()=>AtomBrowserFixture.modules.target.complete(0,'a',true));await acceptedTarget(page);expect((await targetDownload(page)).producingCode).toBeNull();
});

test('recorded half-space validation stays independent of live film weights and validity',async({page})=>{
 for(const recorded of ['standard','extended']){
  await targetFixture(page,{recorded});await page.evaluate(()=>AtomBrowserFixture.modules.target.update());await acceptedTarget(page);const state=await targetState(page);expect(state.result.config.implantationWeights).toBeUndefined();
  const reference=page.getByRole('combobox',{name:'Recorded case',exact:true});await expect(reference).toBeVisible();
  await expect(page.getByText(/2048 incident ions/)).toContainText(recorded==='standard'?'beyond validation grid 60%':'beyond validation grid 100%');if(recorded==='extended')await expect(page.getByText(/2048 incident ions/)).toContainText('beyond display 10%');
  const before=state.reference;await page.evaluate(()=>AtomBrowserFixture.modules.target.invalidate());await expect(reference).toBeVisible();expect((await targetState(page)).reference).toEqual(before);
  if(recorded==='standard'){await reference.selectOption('1');await expect(page.getByText(/2048 incident ions/)).toContainText('beyond validation grid 50%');expect((await targetState(page)).reference.cases[1]).toMatchObject({beyondHistogramFraction:.5,incidentCount:2048});}else expect(before.cases[0]).toMatchObject({beyondHistogramFraction:1,beyondDisplayHistogramFraction:.1,displayPerIncidentDepthFractions:[0,0,.6,.3]});
 }
});

test('target invalid settings recover without mutating the source and logarithmic controls retain physical values',async({page})=>{
 await targetFixture(page);await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.01));await acceptedTarget(page);const rate=(await targetState(page)).latestUpdate.state.neutronRateS;
 await page.evaluate(()=>AtomBrowserFixture.modules.target.invalidSetting());expect(await targetState(page)).toMatchObject({phase:'invalid',result:null,latestUpdate:null,sourceUnchanged:true});
 await page.evaluate(()=>AtomBrowserFixture.modules.target.recoverSetting());await acceptedTarget(page);await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.02));await acceptedTarget(page);expect((await targetState(page)).latestUpdate.state.neutronRateS/rate).toBeCloseTo(2,12);
 await page.getByRole('slider',{name:'Film thickness',exact:true}).fill('-5');await acceptedTarget(page);expect((await targetState(page)).result.config.filmThicknessM).toBeCloseTo(1e-5,18);await expect(page.getByRole('slider',{name:'Film thickness',exact:true})).toHaveAttribute('aria-valuetext','1.000e-5 m');
});

test('target seek, rewind and inactive views stop playback without requesting another solve',async({page})=>{
 await targetFixture(page);await page.evaluate(()=>AtomBrowserFixture.modules.target.update());await acceptedTarget(page);const requests=(await targetState(page)).requests.length;
 const play=page.getByRole('button',{name:'Play calculated run',exact:true}),time=page.getByRole('slider',{name:'Time',exact:true});await page.getByRole('combobox',{name:'Run playback speed',exact:true}).selectOption('0.25');
 await play.click();await expect(play).toHaveAttribute('aria-pressed','true');await time.press('End');await expect(play).toHaveAttribute('aria-pressed','false');
 await page.getByRole('button',{name:'Rewind calculated run',exact:true}).click();await expect(time).toHaveValue('0');await play.click();await page.evaluate(()=>AtomBrowserFixture.modules.target.active(false));await expect(play).toHaveAttribute('aria-pressed','false');expect((await targetState(page)).requests).toHaveLength(requests);
 await page.evaluate(()=>{AtomBrowserFixture.modules.target.active(true);AtomBrowserFixture.modules.target.update(.02);});await expect(play).toBeDisabled();await expect(page.getByRole('button',{name:'Export animation data',exact:true})).toBeDisabled();await acceptedTarget(page);
});

async function neutronFixture(page:import('@playwright/test').Page,closed=false){await loadBrowserModules(page,{neutrons:'e2e/browser-fixtures/neutron-contracts.ts'});await page.evaluate(closed=>AtomBrowserFixture.modules.neutrons.mount(closed),closed);}
const neutronState=(page:import('@playwright/test').Page)=>page.evaluate(()=>AtomBrowserFixture.modules.neutrons.state());
const neutronExport=(page:import('@playwright/test').Page)=>page.getByRole('button',{name:'Export neutron calculation ↓',exact:true});

test('neutron controls preserve vacuum defaults, dimensional conversion and first-flight conservation',async({page})=>{
 await neutronFixture(page);expect((await neutronState(page)).result).toBeNull();await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update());let state=(await neutronState(page)).result;
 expect(state.config.layers[0]).toMatchObject({totalMInv:0,absorptionMInv:0});expect(state.rates.firstAbsorbed).toBe(0);expect(state.detectionRateS).toBe(0);const rate=state.rates.uncollidedEscaped;expect(rate).toBeGreaterThan(0);
 await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update({sourceRateS:1e10,sourceEnergyMeV:14.1}));expect((await neutronState(page)).result.rates.uncollidedEscaped).toBe(rate/2);
 await page.getByRole('slider',{name:'Sample face area',exact:true}).fill('100');await page.getByRole('slider',{name:'Layer thickness',exact:true}).fill('2');state=(await neutronState(page)).result;expect(state.config.sampleAreaM2).toBe(.01);expect(state.config.layers[0].thicknessM).toBe(.02);
 await page.getByRole('slider',{name:'Total coefficient Σₜ',exact:true}).fill('100');await page.getByRole('slider',{name:'Absorption coefficient Σₐ',exact:true}).fill('25');state=(await neutronState(page)).result;expect(state.rates.firstAbsorbed).toBeGreaterThan(0);expect(state.rates.firstScatteredUnresolved).toBeGreaterThan(state.rates.firstAbsorbed);expect(Object.values(state.fractions).reduce((sum:number,value:any)=>sum+value,0)).toBeCloseTo(1,12);expect(state.detectionRateS).toBe(0);await expect(neutronExport(page)).toBeEnabled();
});

test('invalid neutron coefficients clear stale exports and recover without changing source ownership',async({page})=>{
 await neutronFixture(page);await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update());await page.getByRole('slider',{name:'Total coefficient Σₜ',exact:true}).fill('10');await page.getByRole('slider',{name:'Absorption coefficient Σₐ',exact:true}).fill('20');expect((await neutronState(page)).result).toBeNull();await expect(neutronExport(page)).toBeDisabled();
 await page.getByRole('slider',{name:'Total coefficient Σₜ',exact:true}).fill('30');expect((await neutronState(page)).result.config.sourceRateS).toBe(2e10);
 for(const invalid of [null,{sourceRateS:2e10,sourceEnergyMeV:NaN}]){await page.evaluate(value=>AtomBrowserFixture.modules.neutrons.update(value),invalid);expect((await neutronState(page)).result).toBeNull();await expect(neutronExport(page)).toBeDisabled();await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update());expect((await neutronState(page)).result).not.toBeNull();}
 await page.evaluate(()=>{AtomBrowserFixture.modules.neutrons.remember();AtomBrowserFixture.modules.neutrons.pending(true);});expect((await neutronState(page)).sameResult).toBe(true);await expect(neutronExport(page)).toBeDisabled();await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.pending(false));await expect(neutronExport(page)).toBeEnabled();
});

test('beam-off neutron exports retain undefined energy and exact zero-rate assumptions',async({page})=>{
 await neutronFixture(page);await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update({sourceRateS:0,sourceEnergyMeV:null}));await page.getByRole('slider',{name:'Total coefficient Σₜ',exact:true}).fill('100');await page.getByRole('slider',{name:'Absorption coefficient Σₐ',exact:true}).fill('50');let result=(await neutronState(page)).result;expect(result.config.sourceEnergyMeV).toBeNull();expect(result.source.sourceEnergyMeV).toBeNull();expect(result.sourceEnergyMeV).toBeNull();expect(Object.values(result.rates).every(value=>value===0)).toBe(true);expect(result.detectionRateS).toBe(0);
 const pending=page.waitForEvent('download');await neutronExport(page).click();const download=await pending;expect(download.suggestedFilename()).toBe('mass-spinner-neutron-first-flight.json');const saved=JSON.parse(await readFile((await download.path())!,'utf8'));expect(saved.schemaVersion).toBe(1);expect(saved.config).toMatchObject({sourceRateS:0,sourceEnergyMeV:null});expect(saved.config.layers[0].totalMInv).toBe(100);expect(saved.assumptions.length).toBeGreaterThan(0);
 await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update({sourceRateS:1,sourceEnergyMeV:null}));expect((await neutronState(page)).result).toBeNull();await expect(neutronExport(page)).toBeDisabled();await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update({sourceRateS:0,sourceEnergyMeV:null}));result=(await neutronState(page)).result;expect(result.rates.firstAbsorbed).toBe(0);
});

test('evaluated H-1 uses current energy and density, rejects unsupported states and restores custom coefficients',async({page})=>{
 await neutronFixture(page);await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update());await page.getByRole('slider',{name:'Total coefficient Σₜ',exact:true}).fill('100');await page.getByRole('slider',{name:'Absorption coefficient Σₐ',exact:true}).fill('25');const material=page.getByRole('combobox',{name:'Material',exact:true});await material.selectOption('endfb-h1');let result=(await neutronState(page)).result;
 expect(result.config.layers[0].totalMInv).toBeCloseTo(.68302644,14);expect(result.config.layers[0].absorptionMInv).toBeCloseTo(2.9524228e-5,18);expect(result.material.source).toMatchObject({library:'ENDF/B-VIII.1',rawSHA256:'3024d8f0db604b074e33ed8b05027eb9f5a738614041ba44c83f048e0d0bc1af'});
 await page.getByRole('slider',{name:'H-1 atom density',exact:true}).fill('29');expect((await neutronState(page)).result.config.layers[0].totalMInv/result.config.layers[0].totalMInv).toBeCloseTo(10,13);await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update({sourceRateS:2e10,sourceEnergyMeV:14.5}));expect((await neutronState(page)).result.config.layers[0].totalMInv).toBeCloseTo(6.647646,13);
 for(const value of [{sourceRateS:0,sourceEnergyMeV:null},{sourceRateS:2e10,sourceEnergyMeV:.05}]){await page.evaluate(value=>AtomBrowserFixture.modules.neutrons.update(value),value);expect((await neutronState(page)).result).toBeNull();await expect(neutronExport(page)).toBeDisabled();await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update());expect((await neutronState(page)).result).not.toBeNull();}
 await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update({sourceRateS:0,sourceEnergyMeV:null}));await material.selectOption('custom');result=(await neutronState(page)).result;expect(result.config.layers[0]).toMatchObject({totalMInv:100,absorptionMInv:25});expect(result.config.sourceEnergyMeV).toBeNull();expect(result.rates.firstAbsorbed).toBe(0);
});

test('angular refinement and recorded OpenMC evidence stay separate from the live first-flight controls',async({page})=>{
 await neutronFixture(page);await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update());await page.getByRole('slider',{name:'Total coefficient Σₜ',exact:true}).fill('100');await page.getByRole('slider',{name:'Absorption coefficient Σₐ',exact:true}).fill('50');await page.getByText('Angular refinement',{exact:true}).click();await expect(page.getByText('512',{exact:true})).toBeVisible();
 const reference=(await neutronState(page)).result.referenceEvidence;expect(reference).toMatchObject({historiesPerCase:500000,fullBrowserMonteCarlo:false,experimentalValidation:false,appliesToCurrentControls:false,openmcResultsSHA256:'48274869380fbf9ec0bd1b3bbdaf6e088e63a41739286d95a1bd4cde8ac9db8a'});expect(reference.cases[1].openmcAbsorption.mean).toBeGreaterThan(reference.cases[1].firstFlight.firstAbsorbed);
 await page.evaluate(()=>{AtomBrowserFixture.modules.neutrons.update(null);AtomBrowserFixture.modules.neutrons.update();});await page.getByRole('slider',{name:'Total coefficient Σₜ',exact:true}).fill('200');expect((await neutronState(page)).result.referenceEvidence).toEqual(reference);
});

test('closed neutron diagnostics defer work, retain last accepted source and block obsolete exports',async({page})=>{
 await neutronFixture(page,true);await page.evaluate(()=>{AtomBrowserFixture.modules.neutrons.update({sourceRateS:1e10,sourceEnergyMeV:14.1});AtomBrowserFixture.modules.neutrons.update({sourceRateS:2e10,sourceEnergyMeV:14.2});});expect((await neutronState(page)).result).toBeNull();
 await page.getByText('Neutron interactions',{exact:true}).click();await expect.poll(async()=>(await neutronState(page)).result?.source.sourceRateS).toBe(2e10);expect((await neutronState(page)).result.source.sourceEnergyMeV).toBe(14.2);
 await page.getByText('Neutron interactions',{exact:true}).click();await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update({sourceRateS:3e10,sourceEnergyMeV:14.3}));expect((await neutronState(page)).result).toBeNull();await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.pending(false));expect((await neutronState(page)).result).toBeNull();
 await page.getByText('Neutron interactions',{exact:true}).click();await expect.poll(async()=>(await neutronState(page)).result?.config.sourceRateS).toBe(3e10);await expect(neutronExport(page)).toBeEnabled();await page.evaluate(()=>AtomBrowserFixture.modules.neutrons.update(null));expect((await neutronState(page)).result).toBeNull();await expect(neutronExport(page)).toBeDisabled();
});

test('late successful target A cannot replace accepted B or its exported producer identity',async({page})=>{
 await targetFixture(page,{deferred:true});await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.01));await expect.poll(async()=>(await targetState(page)).requests.length).toBe(1);
 await page.evaluate(()=>AtomBrowserFixture.modules.target.update(.02));await expect.poll(async()=>(await targetState(page)).requests.length).toBe(2);expect((await targetState(page)).requests[0].aborted).toBe(true);
 await page.evaluate(()=>AtomBrowserFixture.modules.target.complete(1,'b'));await acceptedTarget(page);const current=await targetState(page);await page.evaluate(()=>AtomBrowserFixture.modules.target.complete(0,'a'));expect((await targetState(page)).result).toEqual(current.result);expect((await targetState(page)).latestUpdate).toEqual(current.latestUpdate);
 const saved=await targetDownload(page);expect(saved.source.beamCurrentA).toBe(.02);expect(saved.producingCode).toEqual(current.result.producingCode);expect(saved.producingCode.sourceHash).toBe('b'.repeat(64));
});

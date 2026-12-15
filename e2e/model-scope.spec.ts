import {openMaterialsChapter} from './antares-course.js';
import {test,expect} from '@playwright/test';

test('transport selection offers atoms only for the matching recorded trajectory',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/antares-materials.html#material-heat-flow');
 const records=page.getByRole('combobox',{name:'Compare completed records',exact:true});
 await expect(records).toBeEnabled({timeout:30000});
 const atoms=page.getByRole('region',{name:'Selected transport record',exact:true}).getByRole('button',{name:'View selected record atoms',exact:true});
 await expect(atoms).not.toBeVisible();
 await records.click();await page.getByRole('option',{name:'Perfect crystal · 480 ps',exact:true}).click();await expect(records).toBeEnabled({timeout:30000});
 await atoms.click();
 await expect(page.getByRole('button',{name:'Transport reference / 480 ps',exact:true})).toHaveAttribute('aria-pressed','true');
 await openMaterialsChapter(page,'Derive and measure heat flow');
 await records.click();await page.getByRole('option',{name:'Carbon vacancy · 1,920 ps',exact:true}).click();await expect(records).toBeEnabled({timeout:30000});
 await atoms.click();
 await expect(page.getByRole('button',{name:'Carbon vacancy / 1920 ps',exact:true})).toHaveAttribute('aria-pressed','true');
 expect(errors).toEqual([]);
});

test('exact numeric entry opens from the keyboard and cancels without changing the slider',async({page})=>{
 await page.goto('/marathon.html');
 const value=page.getByRole('button',{name:'Set the exact value of Axial magnetic field',exact:true});
 await value.focus();await page.keyboard.press('Enter');
 const entry=page.getByRole('spinbutton',{name:'Axial magnetic field (T)',exact:true});
 await expect(entry).toBeFocused();await entry.fill('1.234');await page.keyboard.press('Escape');
 await expect(entry).not.toBeVisible();await expect(value).toBeFocused();
});

// Serialization is a pure unit contract; restoration belongs to the browser event realm.
test('shared scenarios restore exact controls atomically and preserve deferred ownership',async({page})=>{
 const {loadBrowserModules}=await import('./browser-modules.js');
 await loadBrowserModules(page,{scenario:'src/studies/marathon/state/scenario-state.ts'});
 const observed=await page.evaluate(async()=>{
  const {captureScenario,readScenario,restoreScenario,scenarioLink}=AtomBrowserFixture.modules.scenario;
  document.body.innerHTML='<select id="system"><option value="centrifuge">C</option><option value="doublewell-dynamics">D</option></select><input id="field" type="range" min=".04" max=".25" step=".01" value=".1"><input id="mass-b" type="number" min="20" max="200" value="84"><select id="dw-collisionMethod"><option value="fixed">F</option><option value="axisymmetric">A</option></select><input id="dw-seed" type="number" min="0" max="4294967295" value="42"><input id="fusion-beam-enabled" type="checkbox" checked><input id="fusion-beamEnergyKeV" type="range" min="20" max="500" step="5" value="100"><input id="fusion-beamCurrentA" type="range" min="-5" max="0" step=".1" value="-2"><input id="coupled-time" type="range" min="0" max="0" disabled><select id="replay-case" disabled><option>Loading</option></select><input id="replay-time" type="range" min="0" max="20" disabled>';
  const input=(id:string)=>document.getElementById(id) as HTMLInputElement;
  input('field').step='any';input('field').value='.123456';input('dw-collisionMethod').value='axisymmetric';input('dw-seed').value='314159';
  const captured=captureScenario(document,'3'),url=scenarioLink('https://example.org/?private=old#discard',captured),decoded=readScenario(new URL(url).search);
  input('dw-seed').value='1';restoreScenario(document,captured);
  const roundtrip={decoded,seed:input('dw-seed').value,field:captured.controls.field,hash:new URL(url).hash,privateQuery:new URL(url).searchParams.has('private')};
  const offgrid={version:2,level:'2',controls:{'fusion-beamEnergyKeV':123.456,'fusion-beamCurrentA':Math.log10(.00314159)}};
  restoreScenario(document,readScenario(new URL(scenarioLink('https://example.org/',offgrid)).search).scenario);
  const coordinates={linear:Number(input('fusion-beamEnergyKeV').value),log:Number(input('fusion-beamCurrentA').value),linearStep:input('fusion-beamEnergyKeV').step,logStep:input('fusion-beamCurrentA').step};
  let notifications=0,massAtNotification='';input('field').addEventListener('input',()=>{notifications++;massAtNotification=input('mass-b').value;});
  restoreScenario(document,{version:2,level:'3',controls:{field:.13579,'mass-b':100}});
  const rejected:string[]=[];
  for(const controls of [{field:.2,'mass-b':-1},{'fusion-beam-enabled':'false'},{'dw-collisionMethod':'obsolete'}])try{restoreScenario(document,{version:2,level:'3',controls});}catch{rejected.push(Object.keys(controls).join(','));}
  const atomic={notifications,massAtNotification,field:Number(input('field').value),rejected};
  const time=input('coupled-time');let selected=-1;time.addEventListener('input',()=>selected=Number(time.value));
  const cancel=restoreScenario(document,{version:2,level:'2',controls:{'coupled-time':7}}),beforeAccepted=selected;
  time.max='10';time.disabled=false;time.dispatchEvent(new Event('coupled-accepted'));const accepted=selected;
  const cancel2=restoreScenario(document,{version:2,level:'2',controls:{'coupled-time':4}});cancel2();time.value='0';time.dispatchEvent(new Event('coupled-accepted'));cancel();
  const deferred={beforeAccepted,accepted,afterCancelled: selected};
  const create=(id:string,tag:string,markup:string)=>{const node=document.createElement(tag);node.id=id;node.innerHTML=markup;document.body.append(node);return node;};
  const mode=create('material-geometry-mode','select','<option value="independent">I</option><option value="number-density">N</option>');
  const stopping=create('fusion-stopping-model','select','<option value="linear">L</option><option value="geant4-bragg">G</option>');
  const density=create('material-number-density','input','') as HTMLInputElement;Object.assign(density,{type:'number',min:'1',value:'1e27'});
  const materialOrder:string[]=[];for(const node of [mode,density,stopping,input('fusion-beamEnergyKeV')])node.addEventListener(node.tagName==='SELECT'?'change':'input',()=>materialOrder.push(node.id));
  restoreScenario(document,{version:2,level:'2',controls:{'fusion-beamEnergyKeV':123,'material-geometry-mode':'number-density','material-number-density':1e28,'fusion-stopping-model':'geant4-bragg'}});
  const choice=input('replay-case'),replay=input('replay-time');choice.addEventListener('change',()=>{replay.max=choice.value==='short'?'2':'8';replay.value='0';});
  const errors:string[]=[];restoreScenario(document,{version:2,level:'4',controls:{'replay-case':'long','replay-time':6}},{onDeferredError:(error:string)=>errors.push(error)});
  choice.innerHTML='<option value="short">short</option><option value="long">long</option>';choice.disabled=false;replay.disabled=false;
  await new Promise<void>(resolve=>queueMicrotask(resolve));const hydrated={choice:choice.value,time:replay.value,errors};
  choice.value='short';choice.dispatchEvent(new Event('change'));const shortMax=replay.max;
  restoreScenario(document,{version:2,level:'4',controls:{'replay-time':7,'replay-case':'long'}});
  const replayState={hydrated,shortMax,choice:choice.value,time:replay.value};
  const application=create('fuel-application','select','<option value="enrichment">Separation</option>'),current=create('fuel-currentA','input','') as HTMLInputElement;
  Object.assign(current,{type:'number',min:'0',max:'.2',value:'.031'});const fuelOrder:string[]=[];let invalidated=false,detail:unknown;
  current.addEventListener('input',event=>{detail=event instanceof CustomEvent?event.detail:undefined;invalidated=true;fuelOrder.push('current');});
  application.addEventListener('change',()=>{fuelOrder.push('reference');if(!invalidated)current.value='.031';});
  restoreScenario(document,{version:2,level:'2',controls:{'fuel-application':'enrichment','fuel-currentA':.03}});
  const restoredFuel={order:[...fuelOrder],current:current.valueAsNumber,detail};fuelOrder.length=0;
  restoreScenario(document,{version:2,level:'2',controls:{'fuel-application':'enrichment'}});
  return {roundtrip,captured,coordinates,atomic,deferred,materialOrder,replayState,restoredFuel,referenceOnlyOrder:fuelOrder};
 });
 expect(observed.roundtrip).toEqual({decoded:{scenario:observed.captured,invalid:false},seed:'314159',field:.123456,hash:'',privateQuery:false});
 expect(observed.coordinates.linear).toBe(123.456);expect(observed.coordinates.linearStep).toBe('any');expect(observed.coordinates.logStep).toBe('any');
 // Native range inputs canonicalize decimal strings to fifteen significant digits.
 expect(observed.coordinates.log).toBeCloseTo(Math.log10(.00314159),14);
 expect(observed.atomic).toEqual({notifications:1,massAtNotification:'100',field:.13579,rejected:['field,mass-b','fusion-beam-enabled','dw-collisionMethod']});
 expect(observed.deferred).toEqual({beforeAccepted:-1,accepted:7,afterCancelled:7});
 expect(observed.materialOrder).toEqual(['material-geometry-mode','material-number-density','fusion-stopping-model','fusion-beamEnergyKeV']);
 expect(observed.replayState).toEqual({hydrated:{choice:'long',time:'6',errors:[]},shortMax:'2',choice:'long',time:'7'});
 expect(observed.restoredFuel).toEqual({order:['current','reference'],current:.03,detail:'mass-spinner:scenario-restore'});
 expect(observed.referenceOnlyOrder).toEqual(['reference']);
});

test('reactor motion maps actual SI flight, reaction depths and solid-angle populations without frame-rate bias',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 const {mountBrowserFixture}=await import('./browser-modules.js');
 await mountBrowserFixture(page,'e2e/browser-fixtures/reactor-motion.ts');
 const observed=await page.evaluate(()=>{
  const {fixture,neutronPairs,DEFAULT_FUSION_BEAM}=AtomBrowserFixture.modules.fixture;
  const allocated:any[]=[];const make=(...args:any[])=>{const f=fixture(...args);allocated.push(f);return f;};
  try{
   const thin=make(10,1e-7),thinDepths=Array.from({length:thin.count(4)},(_,i)=>thin.point(4,i).x);
   const short=make(10),long=make(20),dt=.01;
   const deltas=[short,long].map(f=>{const a=f.point(0),b=f.point(1);f.layer.tick(dt);return {beam:f.point(0).sub(a).toArray(),neutron:f.point(1).distanceTo(b)};});
   const edited=make();edited.layer.tick(.03);const before=[edited.coordinates(0),edited.coordinates(1)],a=edited.point(0),b=edited.point(1);
   edited.layer.update({...edited.state,energyKeV:400,neutronEnergyMeV:edited.state.neutronEnergyMeV*4},edited.root);
   const after=[edited.coordinates(0),edited.coordinates(1)];edited.layer.tick(dt);
   const edit={before,after,beam:edited.point(0).x-a.x,neutron:edited.point(1).distanceTo(b),neutronEnergy:edited.state.neutronEnergyMeV};
   const fine=make(),coarse=make();for(let i=0;i<20;i++)fine.layer.tick(.01);for(let i=0;i<2;i++)coarse.layer.tick(.1);
   const frameRates=[0,1,2,4].map(index=>({fine:fine.coordinates(index),coarse:coarse.coordinates(index)}));
   const sites=make(),radius=Math.sqrt(sites.state.areaM2/Math.PI);
   const siteRuns=[1,1e11,1e30].map(rate=>{sites.layer.update({...sites.state,neutronRateS:rate},sites.root);return {count:sites.count(4),coordinates:sites.coordinates(4),radii:Array.from({length:sites.count(4)},(_,i)=>{const p=sites.point(4,i);return {depth:p.x,radius:Math.hypot(p.y,p.z)/radius};})};});
   sites.layer.update({...sites.state,neutronRateS:0,neutronEnergyMeV:null},sites.root);const zeroSites=sites.count(4);
   const source=make();source.layer.update({...source.state,neutronRateS:1e30},source.root);
   const pairs=neutronPairs(source),samples=pairs.flatMap((s:any)=>[{birth:s.birth.toArray(),direction:s.direction.toArray()},{birth:s.birth.toArray(),direction:s.opposite.toArray()}]);
   const symmetric=pairs.map((s:any)=>({dot:s.direction.dot(s.opposite),left:s.leftDistance,right:s.rightDistance}));
   const populationRuns=[1,4e9,5e10,1e30].map(rate=>{source.layer.update({...source.state,neutronRateS:rate},source.root);const pairs=neutronPairs(source);return {count:source.count(1),means:[0,1,2].map(axis=>pairs.reduce((sum:number,s:any)=>sum+s.direction.getComponent(axis)+s.opposite.getComponent(axis),0)/(2*pairs.length))};});
   source.layer.update({...source.state,particleRateS:0,neutronRateS:0,neutronEnergyMeV:null,depositedPowerW:0},source.root);
   return {thinDepths,deltas,edit,frameRates,siteRuns,zeroSites,samples,symmetric,radius:Math.sqrt(source.state.areaM2/Math.PI),neutronEnergy:short.state.neutronEnergyMeV,populationRuns,off:[0,1,2,4].map(index=>source.count(index)),beamEnergy:DEFAULT_FUSION_BEAM.beamEnergyKeV};
  }finally{for(const f of allocated)f.dispose();}
 });
 const close=(actual:number,expected:number,tolerance=5e-6)=>expect(Math.abs(actual-expected)).toBeLessThan(tolerance);
 for(const depth of observed.thinDepths){expect(depth).toBeGreaterThan(0);expect(depth).toBeLessThanOrEqual(1e-7);}
 const charge=1.602176634e-19,mass=1.66053906660e-27;
 const beamSpeed=Math.sqrt(2*observed.beamEnergy*1000*charge/(2*mass)),neutronSpeed=Math.sqrt(2*observed.neutronEnergy*1e6*charge/mass);
 for(const delta of observed.deltas){close(delta.beam[0],beamSpeed*2e-7*.01);close(delta.beam[1],0);close(delta.beam[2],0);close(delta.neutron,neutronSpeed*1e-8*.01);}
 expect(observed.edit.after).toEqual(observed.edit.before);close(observed.edit.beam,2*beamSpeed*2e-7*.01);close(observed.edit.neutron,2*neutronSpeed*1e-8*.01);
 for(const run of observed.frameRates){expect(run.fine.length).toBe(run.coarse.length);run.fine.forEach((value:number,i:number)=>close(value,run.coarse[i]));}
 for(const run of observed.siteRuns){expect(run.count).toBe(12);expect(run.coordinates).toEqual(observed.siteRuns[0]!.coordinates);expect(Math.min(...run.radii.map((s:any)=>s.radius))).toBeLessThan(.25);const max=Math.max(...run.radii.map((s:any)=>s.radius));expect(max).toBeGreaterThan(.95);expect(max).toBeLessThanOrEqual(1);for(const site of run.radii)close(site.depth,0);}
 expect(observed.zeroSites).toBe(0);expect(observed.samples.length).toBe(64);
 for(const pair of observed.symmetric){close(pair.dot,-1,1e-5);close(pair.left,pair.right,1e-5);}
 const samples=observed.samples,radius=observed.radius,average=(fn:(s:any)=>number)=>samples.reduce((sum:number,s:any)=>sum+fn(s),0)/samples.length;
 const depths=samples.map((s:any)=>s.birth[0]);expect(Math.min(...depths)).toBeGreaterThan(0);expect(Math.max(...depths)).toBeLessThanOrEqual(1e-6);expect(Math.max(...depths)-Math.min(...depths)).toBeGreaterThan(1e-7);
 close(average(s=>(s.birth[1]**2+s.birth[2]**2)/radius**2),.5,.025);
 for(let axis=0;axis<3;axis++){
  close(average(s=>s.direction[axis]),0,1e-5);close(average(s=>s.direction[axis]**2),1/3,.015);
  close(average(s=>(s.birth[1]**2+s.birth[2]**2)/radius**2*s.direction[axis]),0,1e-5);
  for(let other=0;other<3;other++){close(average(s=>s.birth[other]/radius*s.direction[axis]),0,1e-5);if(axis!==other)close(average(s=>s.direction[axis]*s.direction[other]),0,.015);}
 }
 close(average(s=>(s.birth[1]*s.direction[1]+s.birth[2]*s.direction[2])/Math.hypot(s.birth[1],s.birth[2])),0,1e-5);
 close(average(s=>((s.birth[1]*s.direction[1]+s.birth[2]*s.direction[2])/Math.hypot(s.birth[1],s.birth[2]))**2),1/3,.04);
 for(const outer of [false,true]){const bin=samples.filter((s:any)=>(s.birth[1]**2+s.birth[2]**2>radius**2*.5)===outer);expect(bin.length).toBeGreaterThanOrEqual(24);for(let axis=0;axis<3;axis++)close(bin.reduce((sum:number,s:any)=>sum+s.direction[axis],0)/bin.length,0,1e-5);}
 for(const run of observed.populationRuns){expect(run.count).toBeGreaterThanOrEqual(2);expect(run.count).toBeLessThanOrEqual(64);expect(run.count%2).toBe(0);run.means.forEach((value:number)=>close(value,0,1e-5));}
 expect(observed.off).toEqual([0,0,0,0]);
});

test('heat-depth view preserves physical face mapping, local flux and signed boundary power under refinement',async({page})=>{
 const {mountBrowserFixture}=await import('./browser-modules.js');
 await mountBrowserFixture(page,'e2e/browser-fixtures/heat-inset.ts');
 const observed=await page.evaluate(()=>{
  const heat=AtomBrowserFixture.modules.fixture;
  return {depths:heat.physicalDepths(),local:heat.localFlux(),refinement:heat.refinement(),signed:heat.signedBoundary(),sparse:heat.sparseFlux(),unresolved:heat.unresolvedModes()};
 });
 await test.step('each material uses its actual relative depths, not cell indices',async()=>{
  expect(observed.depths.physicalFaces).toBe(6);expect(observed.depths.fractions).toHaveLength(2);
  for(const region of observed.depths.fractions){expect(region).toHaveLength(3);[0,.25,1].forEach((expected,i)=>expect(Math.abs(region[i]-expected)).toBeLessThan(1e-12));}
 });
 await test.step('unrelated flux maxima cannot change another face reading',async()=>{
  const {before,after}=observed.local;
  expect(before[0]).toBe(0);expect(before[1]).toBeGreaterThan(0);expect(before[1]).toBeLessThan(before[2]);
  expect(before[3]).toBeLessThan(before[4]);expect(before[4]).toBeLessThan(before[5]);
  expect(after.slice(0,-1)).toEqual(before.slice(0,-1));expect(after.at(-1)).toBeGreaterThan(before.at(-1));
 });
 await test.step('refinement retains every physical face without flux-bar overlap or clustered direction cues',async()=>{
  const r=observed.refinement;expect(r.coarse[0]).toBeGreaterThanOrEqual(6);expect(r.coarse[1]).toBeGreaterThanOrEqual(8);
  for(const strip of r.strips){expect(strip.faces).toBe(65);for(const clearance of strip.clearances)expect(clearance).toBeGreaterThan(0);}
  expect(r.pathCount).toBeGreaterThan(0);expect(r.pathCount).toBeLessThanOrEqual(20);expect(r.moved).toBe(true);
  for(const size of [...r.initialExtents,...r.animatedExtents])size.forEach((value:number,i:number)=>expect(Math.abs(value-r.coarse[i])).toBeLessThan(1e-10));
  for(const phase of r.phases)for(const strip of phase){expect(strip.count).toBeGreaterThanOrEqual(3);for(const gap of strip.gaps)expect(gap).toBeGreaterThanOrEqual(12);}
 });
 await test.step('only the boundary flux determines signed coolant power',async()=>{
  const s=observed.signed;
  expect(s.internal).toEqual({direction:'internal only',coolantW:0,running:true});
  expect(s.out).toEqual({direction:'toward coolant',coolantW:10});expect(s.outwardDelta).toBeGreaterThan(0);
  expect(s.inward).toEqual({direction:'toward target',coolantW:-10});expect(s.inwardDelta).toBeLessThan(0);
  expect(s.zero).toEqual({direction:'none',coolantW:0,paths:0,running:false});
 });
 await test.step('sparse boundary and internal fluxes survive refined sampling',async()=>{
  const {boundary,internal}=observed.sparse;
  expect(boundary.direction).toBe('toward coolant');expect(boundary.paths).toBeGreaterThan(0);expect(boundary.visiblePositive).toBe(true);
  expect(boundary.titles.some((title:string)=>title.endsWith('5000 W/m²'))).toBe(true);
  expect(internal.direction).toBe('internal only');expect(internal.paths).toBeGreaterThan(0);expect(internal.visibleNegative).toBe(true);
  expect(internal.titles.some((title:string)=>title.endsWith('-5000 W/m²'))).toBe(true);
 });
 await test.step('unsolved and reference modes never acquire solved coolant power',async()=>{
  const u=observed.unresolved;
  expect(u.initial.direction).toBe('stopping budget');expect(u.initial.coolantW).toBeNull();expect(u.initial.paths).toBeGreaterThan(0);
  expect(u.zero).toEqual({direction:'none',coolantW:null,paths:0,running:false});
  expect(u.reference).toEqual({direction:'reference',coolantW:null,running:true});expect(u.hiddenRunning).toBe(false);
 });
});

test('fuel presentation consumes retained history and accepted coupled budgets without resolving physics',async({page})=>{
 const {mountBrowserFixture}=await import('./browser-modules.js');
 await mountBrowserFixture(page,'e2e/browser-fixtures/fuel-presentation.ts');
 await test.step('revealed history endpoint and cursor use the canonical conserved sampler',async()=>{
  const h=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.history());
  expect(Math.abs(h.endpoint[1]-h.expectedY)).toBeLessThan(1e-9);expect(h.readout).toContain(h.formattedExpected);
  expect(h.startPoints).toHaveLength(1);expect(h.restoredEndpoint).toEqual(h.endpoint);expect(h.y).toEqual(h.expectedYHistory);
 });
 await test.step('momentum and inertia plots and the probe inspect one accepted solution',async()=>{
  const initial=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.startAcceptedUI());
  expect(initial).toEqual({accepted:true,requestCount:1,includeTransport:true});
  for(const key of ['momentum','inertia']){
   await page.getByRole('combobox',{name:'Plot',exact:true}).selectOption(key);
   const plot=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.plotObservation());
   expect(plot.options).toContain(key);expect(plot.hasSvg).toBe(true);expect(plot.text).not.toMatch(/NaN|Infinity/);
   for(const path of plot.paths)expect(path).not.toMatch(/NaN|Infinity/);
  }
  await page.getByRole('slider',{name:'Physical time',exact:true}).fill('.137');
  await page.getByRole('combobox',{name:'Component',exact:true}).selectOption('motion');
  const probe=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.probeObservation());
  expect(probe.requestCount).toBe(1);expect(Math.abs(probe.speedMS-probe.expectedSpeedMS)).toBeLessThanOrEqual(2e-10*Math.max(1,Math.abs(probe.expectedSpeedMS)));expect(probe.timeS).toBe(.137);
  await page.evaluate(()=>AtomBrowserFixture.modules.fixture.disposeAcceptedUI());
 });
 await test.step('drive and cutaway controls preserve accepted physics and dispose owned overlays once',async()=>{
  const initial=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.startCutaway());
  expect(initial.state.cutaway).toBe(.62);expect(initial.state.drive).toBe('all');expect(initial.state.ghost).toBe(true);
  expect(initial.groupVisible).toBe(true);expect(initial.clippingPlanes).toBe(1);
  await page.getByRole('combobox',{name:'Show drive arrows',exact:true}).selectOption('force');
  expect(await page.evaluate(()=>AtomBrowserFixture.modules.fixture.cutawayObservation())).toEqual({changes:1,fieldVisible:false,acceptedUnchanged:true});
  const disposed=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.disposeCutaway());
  expect(disposed.first).toBeGreaterThan(0);expect(disposed.second).toBe(disposed.first);
 });
});

test('reactor layers stop stale motion, retain static reduced-motion output and bound geometry',async({page})=>{
 const {mountBrowserFixture}=await import('./browser-modules.js');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await mountBrowserFixture(page,'e2e/browser-fixtures/reactor-motion.ts');
 const observed=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.lifecycle());
 expect(observed.moving.after).not.toEqual(observed.moving.before);observed.moving.counts.forEach((count:number)=>expect(count).toBeGreaterThan(0));
 for(const x of observed.moving.depths){expect(x).toBeGreaterThanOrEqual(-.29);expect(x).toBeLessThanOrEqual(1e-8);}
 expect(observed.noFusion).toMatchObject({neutrons:0,reactions:0,heat:true});expect(observed.noFusion.beam).toBeGreaterThan(0);expect(observed.noPower).toEqual([0,0]);
 expect(observed.pending).toEqual({visible:false,running:false});expect(observed.invalid).toEqual({hidden:true,visible:false});
 expect(observed.paused.after).toEqual(observed.paused.before);expect(observed.paused.running).toBe(false);expect(observed.paused.changes).toBeGreaterThan(0);
 expect(Math.abs(observed.doubledRadius-2)).toBeLessThan(1e-6);expect(observed.refined.count).toBeLessThanOrEqual(observed.refined.capacity);expect(observed.refined.direction).toBe('toward target');
 expect(observed.reference).toEqual({basis:'power-reference',beam:0,beamOptionHidden:true});
 expect(observed.disabled).toBe(false);expect(observed.resumed).toBe(true);expect(observed.empty).toBe(false);
 expect(observed.large).toBeLessThan(.24);expect(Math.abs(observed.large/observed.small-2)).toBeLessThan(1e-6);expect(observed.shifted).toEqual(observed.beforeShift);
 await page.emulateMedia({reducedMotion:'reduce'});
 const reduced=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.reducedMotion());
 expect(reduced.after).toEqual(reduced.before);expect(reduced.running).toBe(false);expect(reduced.count).toBeGreaterThan(0);
});

test('surface adapters preserve accepted SI projection, selection, and pending ownership in the browser',async({page})=>{
 const {mountBrowserFixture}=await import('./browser-modules.js');
 await mountBrowserFixture(page,'e2e/browser-fixtures/surface.ts');
 const observed=await page.evaluate(async()=>{
  const fixture=AtomBrowserFixture.modules.fixture;
  return {orbit:fixture.orbitProjection(),target:fixture.targetProjection(),viewer:await fixture.acceptedViewerLifecycle(),recovery:fixture.unsupportedRecovery(),equilibrium:fixture.equilibriumSupport()};
 });
 const {orbit,target,viewer,recovery,equilibrium}=observed;
 expect(orbit.hardware).toBe(true);expect(orbit.draws).toBe(1);expect(orbit.vertex).toBeGreaterThanOrEqual(0);
 orbit.colors.forEach((value:number,index:number)=>expect(Math.abs(value-orbit.expectedColors[index])).toBeLessThan(1e-6));
 expect(Math.abs(orbit.z-orbit.expectedZ)).toBeLessThan(1e-8);expect(orbit.readout).toContain(orbit.expectedReadout);expect(orbit.sample).toBe('20');expect(orbit.remainingChildren).toBe(0);
 expect(target.status).toBe('ready');expect(target.backing.readout).toContain('Region: backing');expect(target.backing.readout).toContain('hardware keeps its physical scale');
 expect(target.backing.microscopeMinY).toBeGreaterThan(target.backing.hardwareMaxY);
 expect(Math.abs(target.backing.minDepth-target.backing.filmThickness)).toBeLessThan(1e-9);expect(Math.abs(target.backing.maxDepth-target.backing.totalThickness)).toBeLessThan(1e-9);
 expect(target.film).toEqual({present:true,backingAbsent:true});expect(target.fractionReadout).toContain('fraction');
 expect(target.pending.hardware).toBe(true);expect(target.pending.surfaceAbsent).toBe(true);expect(target.pending.microscopeAbsent).toBe(true);expect(target.pending.selectsHidden).toBe(true);
 expect(target.pending.readout).not.toContain('Region: backing');expect(target.pending.readout).not.toContain('hardware keeps its physical scale');expect(target.pending.readout).not.toContain('fraction');
 expect(viewer.loaded.referenceHidden).toBe(true);expect(viewer.loaded.centerError).toBeLessThan(1e-12);expect(viewer.afterFocus).toBeLessThan(viewer.beforeFocus);expect(viewer.refreshError).toBeLessThan(1e-12);
 expect(viewer.pending).toEqual({referenceHidden:true,hardware:true,surfaceAbsent:true});expect(viewer.acceptedReferenceHidden).toBe(true);expect(viewer.cleared).toEqual({referenceVisible:true,hardwareAbsent:true});expect(viewer.remainingChildren).toBe(0);
 expect(recovery.rejected.children).toBe(0);expect(recovery.rejected.readout).toContain('Geometry outside display domain');expect(recovery.rebuilt).toBe(true);expect(recovery.secondRebuild).toBe(true);
 expect(recovery.pending).toEqual({hardware:true,surfaceAbsent:true,controlsWithheld:true});expect(recovery.remainingChildren).toBe(0);
 expect(Math.abs(equilibrium.opening-equilibrium.expectedOpening)).toBeLessThanOrEqual(1e-10*Math.abs(equilibrium.expectedOpening));expect(equilibrium.opening).not.toBe(equilibrium.unusedPulseRadius);expect(equilibrium.remainingChildren).toBe(0);
});

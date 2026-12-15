import {test,expect,type Page} from '@playwright/test';
import {mountBrowserFixture} from './browser-modules.js';

test.describe('viewer-frame',()=>{

 test.describe('viewer frame lifecycle',()=>{
  test.beforeEach(async({page})=>{await mountBrowserFixture(page,'e2e/browser-fixtures/viewer-frame.ts');});
  test('animation clocks exclude hidden elapsed time and stop on replacement/disposal',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.animationClock());expect(m.initial).toEqual([0,.016]);expect(m.resumed).toEqual([0,.016,0,.016]);expect(m.queued).toEqual([1,0,1,0,1,0,0]);});
  test('replacement releases instanced GPU resources exactly once',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.instancedDisposal());expect(m.replacement).toEqual({instances:1,geometries:1,materials:1});expect(m.instances).toBe(1);});
  test('dimension provenance clears stale labels across pending and failed loads',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.dimensionProvenance());expect(m.assumed).toEqual({hidden:false,text:'Assumed dimensions',hasScale:false,hasPerson:false});expect(m.pending).toBe(true);expect(m.paper).toEqual({hidden:false,text:'Paper model · R 4.2 m'});expect(m.unlabelled).toEqual({hidden:true,text:''});expect(m.empty).toBe(false);expect(m.emptyHidden).toBe(true);});
  test('component framing animates but yields to user input, hidden state and reduced motion',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.componentFraming());expect(m.started).toEqual({frames:1,pose:m.initial});expect(m.moving).not.toEqual(m.initial);expect(m.ended).toBe(0);expect(m.interrupted).toBe(0);expect(m.reduced).toEqual({frames:0,pose:m.focused});expect(m.hiddenFrames).toBe(0);});
  test('bulk tracers do not intercept hardware picking',async({page})=>{expect(await page.evaluate(()=>AtomBrowserFixture.modules.fixture.nonPickableTracers())).toEqual(['vessel']);});
  test('picking prunes hidden and excluded branches before raycasting',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.pickingPruning());expect(m.pruned).toEqual({calls:0,selection:'vessel'});expect(m.activeCalls).toBeGreaterThan(0);});
  test('hover samples only the latest pointer per frame and cancels stale lifecycle work',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.hoverLifecycle());expect(m.queued).toEqual({raycasts:0,hover:0,frames:1});expect(m.first).toEqual({raycasts:1,hover:[null]});expect(m.second).toEqual({raycasts:2,hasHit:true});expect(m.replaced).toBe(2);expect(m.disposedFrames).toBe(0);expect(m.disposedHover).toBe(2);});
  test('captured drag belongs to one pointer and cancellation never commits',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.dragOwnership());expect(m.disabled).toBe(true);expect(m.foreign).toEqual(['start']);expect(m.escaped).toEqual({events:['start','move','cancel'],enabled:true});expect(m.cancelled).toEqual([{event:'cancel',enabled:true},{event:'cancel',enabled:true}]);expect(m.last).toBe('end');expect(m.ends).toBe(1);});
  test('SI camera synchronization avoids echoes and honors picking filters',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.cameraSynchronization());expect(m.applied.positionError).toBeLessThan(1e-12);expect(m.applied.target).toEqual([.02,0,0]);expect(m.applied.callbacks).toBe(0);expect(m.keyboardCallbacks).toBeGreaterThan(0);expect(m.selected).toEqual([]);});
  test('vessel focus and highlighting exclude laboratory context',async({page})=>{const m=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.contextIsolation());expect(m.poses.room).toEqual(m.poses.plain);expect(m.materials).toEqual([true,true,true]);});
 });

});

test.describe('viewer-camera',()=>{

const fixture='e2e/browser-fixtures/viewer-camera.ts';
const cornersInside=(corners:number[][])=>{for(const [x,y,z]of corners){expect(Math.abs(x!)).toBeLessThan(1);expect(Math.abs(y!)).toBeLessThan(1);expect(z).toBeGreaterThanOrEqual(-1);expect(z).toBeLessThanOrEqual(1);}};

 test('opt-in portrait composition fits projected SI corners and fills more of the narrow viewport',async({page})=>{
  await mountBrowserFixture(page,fixture);const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.portraitFit());
  expect(result.directionError).toBeLessThan(1e-10);cornersInside(result.corners);expect(result.distanceRatio).toBeLessThan(.85);expect(result.events).toEqual([]);
 });
 test('pristine desktop/portrait crossings choose their composition without camera synchronization echoes',async({page})=>{
  await mountBrowserFixture(page,fixture);const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.portraitRoundTrip());
  for(const error of [result.initialDirectionError,result.portraitDirectionError,result.finalDirectionError,result.positionError])expect(error).toBeLessThan(1e-10);
  cornersInside(result.corners);expect(result.events).toEqual([]);
 });
 test('explicit user framing retains orbit, focused target and relative zoom through portrait round trips',async({page})=>{
  await mountBrowserFixture(page,fixture);const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.userCameraRoundTrip());
  for(const error of [result.narrowOrbitError,result.narrowTargetError,result.positionError,result.targetError,result.keyboardOrbitError])expect(error).toBeLessThan(1e-10);
  expect(result.events).toEqual([]);
 });
 test('focusing a component suppresses automatic portrait reorientation while a missing component does not',async({page})=>{
  await mountBrowserFixture(page,fixture);const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.componentCamera());
  for(const error of [result.missingDirectionError,result.focusedOrbitError,result.focusedTargetError])expect(error).toBeLessThan(1e-10);
 });
 test('non-opt-in assets retain the existing portrait direction and sphere fit',async({page})=>{
  await mountBrowserFixture(page,fixture);const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.legacyPortrait());
  expect(result.directionError).toBeLessThan(1e-10);cornersInside(result.corners);
 });
 test('pending preserves accepted hardware and user camera, withholding stale fields until same-shape acceptance',async({page})=>{
  await mountBrowserFixture(page,fixture);const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.pendingRetainsCamera());
  for(const cycle of result.cycles){
   expect(cycle.pending.pose).toEqual(result.pose);expect(cycle.pending.referenceVisible).toBe(false);expect(cycle.pending.sameHardware).toBe(true);
   expect(cycle.pending.numericalPresent).toBe(false);expect(cycle.pending.samplePresent).toBe(false);expect(cycle.pending.representation.status).toBe('pending');expect(cycle.pending.representation.numerical).toBe(false);
   expect(cycle.pending.selectsHidden).toBe(true);expect(cycle.pending.hasStaleUnit).toBe(false);
   expect(cycle.accepted.pose).toEqual(result.pose);expect(cycle.accepted.sameHardware).toBe(true);expect(cycle.accepted.representation.status).toBe('ready');expect(cycle.accepted.representation.numerical).toBe(true);
  }
  expect(result.beforeDispose).toEqual({fieldDisposals:1,hardwareDisposals:0});expect(result.hardwareDisposals).toBeGreaterThan(0);expect(result.remainingChildren).toBe(0);
 });
 test('a true dimension change after pending replaces hardware and refits the camera',async({page})=>{
  await mountBrowserFixture(page,fixture);const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.dimensionChangeRefits());
  expect(result.sameHardware).toBe(false);expect(result.after).not.toEqual(result.before);expect(result.referenceVisible).toBe(false);expect(result.status).toBe('ready');
 });
 test('initial pending, invalid and null states expose no stale accepted geometry or samples',async({page})=>{
  await mountBrowserFixture(page,fixture);const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.invalidClearsGeometry());
  expect(result.initial).toEqual({referenceVisible:true,assemblyChildren:0});
  for(const cycle of result.cycles){expect(cycle.cleared).toEqual({referenceVisible:true,assemblyChildren:0,numerical:false});expect(cycle.sameHardware).toBe(false);}
 });

});

test.describe('viewer-scene',()=>{


 test.describe('viewer scene ownership',()=>{
  test.beforeEach(async({page})=>{await mountBrowserFixture(page,'e2e/browser-fixtures/viewer-scene.ts');});
  test('selection separates hardware without drift and visible Assemble restores it',async({page})=>{
   const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.assemblySelection());
   expect(r.initial).toEqual({state:'separating',unmoved:true});expect(r.separated.state).toBe('exploded');expect(r.separated.ticks).toBeGreaterThanOrEqual(3);expect(r.separated.movedHalf).toBeGreaterThan(0);expect(r.separated.movedEnd).toBeGreaterThan(0);expect(r.separated.gasMask).toBe(0);expect(r.separated.emissive).toBeGreaterThan(.5);expect(r.switched).toEqual({unmoved:true,component:'electrodes'});expect(r.restored).toEqual({state:'assembled',position:true,gasMask:3,hidden:true});
  });
  test('reduced motion separates immediately and numerical selection restores assembled hardware',async({page})=>{
   const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.assemblyReduced());expect(r).toEqual({exploded:{state:'exploded',frames:1},after:0,restored:{position:true,gasMask:3,state:'assembled'}});
  });
  test('room context neither affects framing nor moves during separation',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.assemblyContext());expect(r.poses[0]).toEqual(r.poses[1]);expect(r.separated).toEqual({position:true,mask:1,visible:true});expect(r.restored).toBe(true);});
  test('interrupt, reload and disposal restore hardware without stale callbacks',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.assemblyInterrupted());expect(r.states).toEqual(Array(3).fill({position:true,frames:0}));expect(r.selectedFrames).toBe(1);expect(r.disposedFrames).toBe(0);expect(r.finalPosition).toBe(true);});
  test('hardware picking ignores non-actionable trajectories across scales',async({page})=>{const rows=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.hardwarePicking());expect(rows).toHaveLength(3);for(const r of rows){expect(r.offset).toBeGreaterThan(40);expect(r.selections).toBe(1);expect(r.selected).toBe('vessel');expect(r.state).toBe('separating');}});
  test('reset sightlines expose radial fields through every cylindrical cutaway',async({page})=>{const hits=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.resetCutaways());expect(hits).toEqual(Array(30).fill('electric-radial'));});
  test('sample outlines preserve exact support, raw colors and batched surfaces',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.sampleOutlines());expect(r.rows).toHaveLength(3);for(const row of r.rows){expect(row.count).toBe(1);expect(row.error).toBeLessThan(1e-7);expect(row.colors).toEqual(row.expectedColors);expect(row.batches).toBe(1);expect(row.hasReadout).toBe(true);}expect(r.pendingCleared).toBe(true);});
  test('target outlines match true-depth and microscope cells and clear with hardware view',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.targetOutlines());expect(r.status).toBe('ready');expect(r.rows).toHaveLength(3);for(const row of r.rows){expect(row.count).toBe(32);expect(row.minError).toBeLessThan(1e-9);expect(row.maxError).toBeLessThan(1e-9);expect(row.contained.every(Boolean)).toBe(true);}expect(r.cleared).toBe(true);expect(r.microscopeCleared).toBe(true);});
  test('target reset exposes true-depth films at both supported area extremes',async({page})=>{const rows=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.targetReset());expect(rows).toEqual(Array(2).fill({status:'ready',field:true,blockers:0}));});
  test('reactor clock survives live refresh and pauses for hiding, reduced motion and disposal',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.reactorLifecycle());expect(r.frameCounts.every((n:number)=>n===1)).toBe(true);expect(r.updated).not.toEqual(r.initial);expect(r.resumed).toEqual(r.beforeHidden);expect(r.movedAfterResume).not.toEqual(r.beforeHidden);expect(r.hiddenFrames).toBe(0);expect(r.reducedFrames).toBe(0);expect(r.restoredFrames).toBe(1);expect(r.inactiveFrames).toBe(0);expect(r.activeFrames).toBe(1);expect(r.disposedFrames).toBe(0);expect(r.listeners).toBe(0);});
  test('accepted physics retains automatic portrait composition until user framing',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.automaticPortrait());expect(r.ready).toBe(true);expect(r.viewers).toBe(1);expect(r.initialError).toBeLessThan(1e-9);expect(r.portraitError).toBeLessThan(1e-9);});
  test('explicit SI camera survives accepted reload and portrait round trip',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.ownedCameraRefresh());expect(r.reloadErrors.every((x:number)=>x<1e-12)).toBe(true);expect(r.portraitError).toBeLessThan(1e-9);expect(r.restoredErrors[0]).toBeLessThan(1e-9);expect(r.restoredErrors[1]).toBeLessThan(1e-12);});
  test('pinned different geometry shares the current SI camera after portrait resize',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.pinnedCamera());expect(r.viewers).toBe(2);expect(r.errors.every((x:number)=>x<1e-12)).toBe(true);});
 });

});

test.describe('viewer-frame-async',()=>{

async function run(page:Page,name:string,arg?:unknown){
 await mountBrowserFixture(page,'e2e/browser-fixtures/viewer-frame-async.ts');
 try{return await page.evaluate(async({name,arg})=>AtomBrowserFixture.modules.fixture[name](arg),{name,arg});}
 finally{await page.evaluate(()=>AtomBrowserFixture.modules.fixture.dispose());}
}
function corners(points:number[][][]){for(const set of points)for(const [x,y]of set){expect(Math.abs(x!)).toBeLessThanOrEqual(1);expect(Math.abs(y!)).toBeLessThanOrEqual(1);}}

 test('loading draws once after the final camera pose is set',async({page})=>{const r=await run(page,'initialDraw');expect(r.renders).toBe(1);expect(r.rendered).toEqual(r.final);});
 test('loading draws the accepted surface without an intermediate reference frame',async({page})=>{const r=await run(page,'initialDraw',true);expect(r.renders).toBe(1);expect(r.reference).toBe(false);expect(r.assembly).toBe(true);expect(r.rendered).toEqual(r.final);});
 test('failed initialization releases the draw hold before a retry',async({page})=>{expect(await run(page,'failedInitialization')).toEqual({failed:false,retried:true,draws:1});});
 test('shader preparation keeps new surfaces and camera inputs, with no early draw or animation',async({page})=>{
  const r=await run(page,'preparingSurface');expect(r.initial).toEqual({pending:1,renders:0,status:'Loading 3D…'});expect(r.waiting).toEqual({frames:0,renders:0});expect(r.changed).toEqual({pending:1,renders:0});expect(r.loaded).toBe(true);expect(r.renders).toBe(1);expect(r.frames).toBe(1);expect(r.reference).toBe(false);expect(r.positionError).toBeLessThan(1e-12);expect(r.target).toEqual([.02,0,0]);expect(r.status).toBe('');
 });
 test('obsolete shader preparation cannot draw or release a replacement load',async({page})=>{expect(await run(page,'obsoletePreparation')).toEqual({pending:2,obsolete:false,earlyRenders:0,changed:1,replaced:true,renders:1});});
 test('disposal during shader preparation cannot draw or restart animation',async({page})=>{expect(await run(page,'disposedPreparation')).toEqual({loaded:false,renders:0,frames:0,children:0});});
 test('shader preparation failure reports an error and permits retry',async({page})=>{expect(await run(page,'rejectedPreparation')).toEqual({failed:{loaded:false,renders:0,frames:0,status:'3D unavailable'},retried:true,renders:1});});
 test('internal camera transactions draw once after OrbitControls has applied the final pose',async({page})=>{const r=await run(page,'cameraTransactions');for(const change of r.changes){expect(change.immediate).toBe(0);expect(change.draws).toBe(1);expect(change.rendered).toEqual(change.final);}expect(r.userDraws).toBeGreaterThan(0);});
 test('paired SI cameras resize independently without relaying programmatic fits or compounding zoom',async({page})=>{const r=await run(page,'pairedCameras');expect(r.initialEvents).toEqual([]);for(const step of r.resizes){expect(step.events).toEqual([]);expect(step.distance).toBeLessThan(1e-12);}expect(r.restoredDistance).toBeLessThan(1e-12);expect(r.lastEvent).toBe('a');expect(r.synchronizedDistance).toBeLessThan(1e-12);});
 test('apparatus-only framing preserves SI dimensions and fits desktop and phone views',async({page})=>{const r=await run(page,'framing');corners(r.corners);expect(r.before).toEqual(r.after);expect(r.scalePerson).toBe(false);expect(r.empty).toBe(false);});
 test('real OrbitControls retain the horizontal reference/accepted frame and cutaway sightline',async({page})=>{
  const r=await run(page,'orbitFrame');expect(r.axis[0]).toBeGreaterThan(0);expect(Math.abs(r.axis[1])).toBeLessThan(r.axis[0]*.2);expect(r.acceptedAxis[0]).toBeGreaterThan(0);expect(Math.abs(r.acceptedAxis[1])).toBeLessThan(r.acceptedAxis[0]*.01);expect(r.upError).toBeLessThan(1e-12);expect(r.controls).toBe(2);expect(r.localDirection[1]).toBeGreaterThan(.9);expect(r.localDirection[2]).toBeLessThan(0);expect(r.updateDrift).toBeLessThan(1e-12);expect(r.userMovement).toBeGreaterThan(.01);expect(r.targetDrift).toBeLessThan(1e-12);expect(r.resetError).toBeLessThan(1e-12);expect(r.pendingControls).toBe(2);expect(r.pendingUpError).toBeLessThan(1e-12);
 });
 test('resize refits both representations while retaining relative user zoom, orbit and target',async({page})=>{for(const r of await run(page,'resizeRepresentations')){corners(r.corners);expect(r.targetError).toBeLessThan(1e-12);expect(r.zoomError).toBeLessThan(1e-10);expect(r.updateDrift).toBeLessThan(1e-12);}});
 test('SI-framed hardware shadows exclude the numerical surfaces and preserve rendering on resize',async({page})=>{const r=await run(page,'shadows');expect(r.initial.key).toBe(true);expect(r.initial.hardwareCast).toBe(true);expect(r.initial.far).toBeGreaterThan(0);expect(r.initial.near).toBeGreaterThan(0);expect(r.numericalShadows.every((v:boolean)=>!v)).toBe(true);expect(r.bounds.left).toBeLessThan(0);expect(r.bounds.right).toBeGreaterThan(0);expect(r.bounds.far).toBeGreaterThan(r.bounds.near);expect(Number.isFinite(r.cameraLength)).toBe(true);expect(r.released).toBe(true);});
 test('the actual ray/pixel path selects displayed rear impacts before hardware with deterministic overlaps',async({page})=>{const r=await run(page,'impactPicking');expect(r.nearestHardware).toBe(true);expect(r.rearHit).toBe(true);expect(r.offPixelHit).toBe(false);expect(r.renderOrder).toBe(1);expect(r.depthTest).toBe(false);expect(r.firstReading).toContain('Species 2 · end · 0.02 s · 20 eV · 0, 0.2, 0.5 m');expect(r.firstSelection).toEqual([]);expect(r.rearReading).toContain('Species 1 · wall · 0.01 s · 10 eV · 0, -0.2, 0.5 m');expect(r.selected).toBe('vessel');expect(r.impactRepresentation.layer).toBe('impacts');expect(r.impactRepresentation.numerical).toBe(true);expect(r.hardwareRepresentation.numerical).toBe(false);});
 test('paused display changes share one draw with the final camera and surface state',async({page})=>{const r=await run(page,'pausedBatch');expect(r.waiting).toEqual({draws:0,frames:1});expect(r.draws).toBe(1);expect(r.frames).toBe(0);expect(r.reference).toBe(false);expect(r.assembly).toBe(true);expect(r.rendered).toEqual(r.final);});
 test('animation draws its latest state once in the same frame and leaves no extra draw after pause',async({page})=>{expect(await run(page,'animationDraws')).toEqual({initialFrames:1,steps:[{draws:1,x:1,frames:1},{draws:2,x:2,frames:0}]});});
 test('hidden, replacement and disposed viewers do not submit queued stale draws',async({page})=>{expect(await run(page,'staleDraws')).toEqual({hiddenFrames:0,hiddenDraws:0,refreshedFrames:0,visibleFrames:1,visibleDraws:1,replacement:{frames:0,draws:2},disposedFrames:0,disposedDraws:2});});
 test('component camera motion submits one final camera per animation frame',async({page})=>{const r=await run(page,'componentMotion');for(const [i,step]of r.steps.entries()){expect(step.draws).toBe(i+1);expect(step.rendered).toEqual(step.final);}expect(r.frames).toBe(0);});
 test('inactive hardware withholds queued draws and draws current state when activated',async({page})=>{const r=await run(page,'inactiveDraws');expect(r.inactiveFrames).toBe(0);expect(r.changedFrames).toBe(0);expect(r.activeFrames).toBe(1);expect(r.draws).toBe(1);expect(r.rendered).toEqual(r.final);});

});


test('preloaded reactor state owns animation only while active, current and mounted',async({page})=>{
 await mountBrowserFixture(page,'e2e/browser-fixtures/viewer-scene.ts');
 const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.reactorPreloadLifecycle());
 expect(result.basis).toBe('initial source');expect(result.counts).toEqual([1,0,1,0,1,0,1,0]);expect(result.beforeDraws).toEqual([1,1]);expect(result.children).toBe(0);
});

test.describe('apparatus wrapper ownership',()=>{
 test.beforeEach(async({page})=>{await mountBrowserFixture(page,'e2e/browser-fixtures/apparatus-wrapper.ts');});
 test('deferred imports allocate no hidden viewer and resume the requested asset',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.deferredVisibility());expect(r).toEqual({hiddenCreated:0,created:1,loads:['/models/beam-target.glb']});});
 test('current mode wins across initial module import and initial model loading',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.initialModeOwnership());expect(r.initialLoads).toEqual(['/models/beam-target.glb']);expect(r.loads).toEqual(['/models/beam-target.glb','/models/beam-target.glb']);});
 test('asset errors expose retry and component selection reaches the current viewer',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.retryAndComponent());expect(r.failedRetryHidden).toBe(false);expect(r.retried).toEqual({attempts:2,hidden:true});expect(r.selected.at(-1)).toBe('target');});
 test('component choices wait for current success and reject stale and failed loads',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.componentLoadOwnership());expect(r.initialDisabled).toBe(true);expect(r.superseded).toEqual({loads:2,disabled:true});expect(r.acceptedDisabled).toBe(false);expect(r.resumedDisabled).toBe(false);expect(r.failedDisabled).toBe(true);});
 test('disposal cancels deferred viewer construction and releases observer ownership',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.cancelledConstruction());expect(r).toEqual({created:0,children:0,disconnected:1});});
});

test.describe('apparatus control ownership',()=>{
 test.beforeEach(async({page})=>{await mountBrowserFixture(page,'e2e/browser-fixtures/apparatus-controls.ts');});
 test('beam component dropdown invokes its existing inspector',async({page})=>{
  const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.componentDropdown());
  expect(result).toEqual({enabled:true,selected:['target'],value:'target'});
 });
 test('observer reveal resumes the loaded apparatus without resetting preferences',async({page})=>{
  const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.observerResume());
  expect(result).toEqual({initialLoads:1,loads:1,paused:true,beamVisible:false,active:true});
 });
 test('failed loads retry while repeated reveals deduplicate the pending load',async({page})=>{
  const result=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.failedLoadRetry());
  expect(result).toEqual({pendingLoads:1,retryVisible:true,retryLoads:2,finalLoads:2});
 });
});

test.describe('apparatus viewer ownership',()=>{
 test.beforeEach(async({page})=>{await mountBrowserFixture(page,'e2e/browser-fixtures/apparatus-viewer.ts');});
 test('3D viewer retains only the latest asynchronous model and releases stale results',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.latestModel());expect(r.loaded).toEqual({accepted:true,stale:false,hasSecond:true,hasFirst:false,first:{geometry:1,material:1,texture:1},second:{geometry:0,material:0,texture:0}});expect(r.disposed).toEqual({second:{geometry:1,material:1,texture:1},display:1,controls:1,observer:1});});
 test('3D viewer suppresses obsolete errors, reports current failure, and permits retry',async({page})=>{expect(await page.evaluate(()=>AtomBrowserFixture.modules.fixture.currentError())).toEqual({stale:false,oldErrors:0,failed:false,currentErrors:1,failureStatus:'3D unavailable',retried:true,retryStatus:'',images:0});});
 test('3D viewer disposes results arriving after unmount',async({page})=>{expect(await page.evaluate(()=>AtomBrowserFixture.modules.fixture.lateResult())).toEqual({accepted:false,disposal:{geometry:1,material:1,texture:1},afterDispose:false});});
 test('3D viewer rejects empty geometry as an actual asset failure',async({page})=>{expect(await page.evaluate(()=>AtomBrowserFixture.modules.fixture.emptyGeometry())).toEqual({accepted:false,errors:1});});
 test('3D viewer uses ancestor component IDs, restores PBR materials, and raycasts actual geometry',async({page})=>{expect(await page.evaluate(()=>AtomBrowserFixture.modules.fixture.materialPicking())).toEqual({id:'target',unidentified:null,cloned:true,mapPreserved:true,highlightDisposed:1,restored:true,originalDisposal:{material:0,texture:0},dragged:[],picked:['target'],hidden:['target']});});
 test('3D camera controls rotate, zoom within bounds, reset and resize without animation loops',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.cameraControls());expect(r.initialView.aspect).toBe(800/600);expect(r.initialView.size).toEqual([800,600,false]);expect(r.initialView.near).toBeGreaterThan(0);expect(r.arrowPrevented).toBe(true);expect(r.rotation).toBeGreaterThan(.01);expect(r.resetError).toBeLessThan(1e-10);expect(r.zoomed).toBeLessThan(r.before);expect(r.zoomResetError).toBeLessThan(1e-10);expect(r.minimum.distance).toBeGreaterThanOrEqual(r.minimum.bound-1e-10);expect(r.maximum.distance).toBeLessThanOrEqual(r.maximum.bound+1e-10);expect(r.otherPrevented).toBe(false);expect(r.restoredDraws).toBe(1);expect(r.disposedDraws).toBe(0);expect(r.children).toBe(0);});
 test('apparatus-specific presentation fit scales the default and reset while preserving user zoom on mobile resize',async({page})=>{const r=await page.evaluate(()=>AtomBrowserFixture.modules.fixture.presentationFit());expect(Math.abs(r.scale-.78)).toBeLessThan(1e-12);expect(Math.abs(r.restoredRelative-r.relative)).toBeLessThan(1e-12);expect(Math.abs(r.fitRatio-1)).toBeLessThan(1e-12);});
});

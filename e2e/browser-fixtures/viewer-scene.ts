import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createAssemblyLayout} from '../../src/studies/marathon/view/assembly-layout.js';
import * as viewerModule from '../../src/studies/marathon/view/apparatus-viewer.js';
import {createApparatusViewer} from '../../src/studies/marathon/view/apparatus-viewer.js';
import {createSurfaceLayer} from '../../src/studies/marathon/view/surface-layer.js';
import {surfaceState,type SurfaceSnapshot} from '../../src/studies/marathon/view/surface-state.js';
import {sourceMotionState} from '../../src/studies/marathon/view/reactor-motion.js';
import {DEFAULT_FUSION_BEAM,simulateFusionBeam} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {DEFAULT_COUPLED_TARGET,simulateCoupledTarget} from '../../src/studies/marathon/beam/coupled-target.js';
import {setupFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge-ui.js';
import {simulateFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.js';
import {simulateFuelOperation} from '../../src/studies/marathon/centrifuge/fuel-operation.js';
import * as geometry from '../../src/studies/marathon/centrifuge/fuel-centrifuge-geometry.js';

// Real same-origin frame per apparatus; GPU rendering alone is injected.
function browserFrame(html='<main></main>'){
 const frame=document.createElement('iframe');document.body.append(frame);
 const win=frame.contentWindow! as Window & typeof globalThis;win.document.body.innerHTML=html;
 return {win,doc:win.document,close:()=>frame.remove()};
}
const bounds={width:800,height:600,left:0,top:0,right:800,bottom:600,x:0,y:0,toJSON(){}};
const snapshot=(length=1):SurfaceSnapshot=>({model:'rotating',domain:{kind:'cylinder',radiusM:.2,lengthM:length},timeS:0,
 fields:[{id:'electric-radial',coordinate:'radius',positionsM:[0,.1,.2],values:[0,1,2],domain:[0,2],unit:'V/m',label:'E',measure:'point',region:'plasma',scope:'Prescribed field'}],
 counts:[],scalars:[],unsupported:[],impacts:[],tracks:[{speciesIndex:0,positionsM:[[.1,.15,0],[.1,.15,length]],scope:'Interior trajectory'}]});
function assembly(){
 const root=new THREE.Group(),module=new THREE.Group();root.rotation.y=.7;root.position.set(-.4,.2,.1);
 module.scale.set(2,.7,1.3);module.rotation.z=.3;root.add(module);
 const material=new THREE.MeshStandardMaterial({color:0x7e8b8e});
 function part(id:string,z:number,parent:THREE.Object3D=root){const mesh=new THREE.Mesh(new THREE.BoxGeometry(.2,.2,.1),material);mesh.userData.componentId=id;mesh.position.z=z;parent.add(mesh);return mesh;}
 const vessel=part('vessel',0),coils=part('coils',.6,module),electrodes=part('electrodes',1),gas=part('slice',.5);gas.userData.quantitativeOnly=true;gas.layers.mask=3;
 const motion=new THREE.Group();motion.userData.nonPickable=true;root.add(motion);const tracer=part('coils',.5,motion);
 return {root,vessel,coils,electrodes,gas,tracer};
}
function assemblyFixture(reduced=false){
 const realm=browserFrame(),{win,doc}=realm,frame=doc.querySelector('main')!;frame.getBoundingClientRect=()=>bounds;
 let serial=0;const frames=new Map<number,FrameRequestCallback>();
 win.requestAnimationFrame=fn=>{frames.set(++serial,fn);return serial;};win.cancelAnimationFrame=id=>{frames.delete(id);};
 Object.defineProperty(win,'matchMedia',{value:()=>({matches:reduced,addEventListener(){},removeEventListener(){}})});
 let camera:THREE.PerspectiveCamera;
 const a=assembly(),viewer=createApparatusViewer(frame,{loader:{loadAsync:async()=>({scene:a.root})},
  displayFactory:()=>({renderer:{render(){},clear(){},setSize(){},shadowMap:{needsUpdate:false}},dispose(){}}),
  controlsFactory:value=>{camera=value;return {target:new THREE.Vector3(),minDistance:0,maxDistance:100,update(){camera.lookAt(this.target);},addEventListener(){},removeEventListener(){},dispose(){}};}});
 return {...a,viewer,frame,doc,frames,close(){viewer.dispose();realm.close();},step(time:number){const callbacks=[...frames.values()];frames.clear();callbacks.forEach(fn=>fn(time));}};
}
export async function assemblySelection(){
 const f=assemblyFixture(),position=f.coils.position.clone();try{
  await f.viewer.load({model:'assembly'});let physicsTicks=0;f.viewer.setAnimation(()=>physicsTicks++);f.viewer.explode('coils');
  const initial={state:f.viewer.canvas.dataset.assemblyState,unmoved:f.coils.position.equals(position)};f.step(0);f.step(200);const halfway=f.coils.position.clone();f.step(450);
  const separated={state:f.viewer.canvas.dataset.assemblyState,ticks:physicsTicks,movedHalf:halfway.distanceTo(position),movedEnd:f.coils.position.distanceTo(halfway),gasMask:f.gas.layers.mask,emissive:(f.coils.material as THREE.MeshStandardMaterial).emissiveIntensity};
  const end=f.coils.position.clone();f.viewer.explode('electrodes');const switched={unmoved:f.coils.position.equals(end),component:f.viewer.canvas.dataset.assemblyComponent};
  f.frame.querySelector<HTMLButtonElement>('.assembly-view button')!.click();f.step(500);f.step(820);
  return {initial,separated,switched,restored:{state:f.viewer.canvas.dataset.assemblyState,position:f.coils.position.equals(position),gasMask:f.gas.layers.mask,hidden:f.frame.querySelector<HTMLElement>('.assembly-view')!.hidden}};
 }finally{f.close();}
}
export async function assemblyReduced(){const f=assemblyFixture(true),position=f.coils.position.clone();try{
 await f.viewer.load({model:'assembly'});f.viewer.explode('coils');const exploded={state:f.viewer.canvas.dataset.assemblyState,frames:f.frames.size};f.step(0);const after=f.frames.size;
 f.viewer.select('slice');f.viewer.explode('slice');return {exploded,after,restored:{position:f.coils.position.equals(position),gasMask:f.gas.layers.mask,state:f.viewer.canvas.dataset.assemblyState}};
}finally{f.close();}}
export async function assemblyContext(){const plain=assemblyFixture(),room=assemblyFixture();try{
 const context=new THREE.Group();context.userData={viewContext:true,nonPickable:true};room.root.add(context);
 const floor=new THREE.Mesh(new THREE.BoxGeometry(100,1,100),new THREE.MeshStandardMaterial());floor.position.set(0,-10,0);context.add(floor);
 await plain.viewer.load({model:'plain'});await room.viewer.load({model:'room'});const poses=[room.viewer.cameraPose(),plain.viewer.cameraPose()];
 const position=floor.position.clone();room.viewer.explode('coils');room.step(0);room.step(450);const separated={position:floor.position.equals(position),mask:floor.layers.mask,visible:context.visible};
 room.viewer.explode(null);room.step(500);room.step(820);return {poses,separated,restored:floor.position.equals(position)};
}finally{plain.close();room.close();}}
export async function assemblyInterrupted(){const f=assemblyFixture();try{
 await f.viewer.load({model:'assembly'});const initial=f.coils.position.clone(),states:any[]=[];
 f.viewer.explode('coils');f.step(0);f.step(100);f.viewer.explode(null);f.step(120);f.step(440);states.push({position:f.coils.position.equals(initial),frames:f.frames.size});
 f.viewer.explode('coils');f.step(500);f.viewer.select(null);const selectedFrames=f.frames.size;f.step(600);states.push({position:f.coils.position.equals(initial),frames:f.frames.size});
 f.viewer.explode('coils');await f.viewer.load({model:'assembly'});states.push({position:f.coils.position.equals(initial),frames:f.frames.size});
 f.viewer.explode('coils');f.viewer.dispose();const disposedFrames=f.frames.size;f.step(1000);return {states,selectedFrames,disposedFrames,finalPosition:f.coils.position.equals(initial)};
}finally{f.close();}}
async function viewerFixture(){
 const realm=browserFrame(),{win,doc}=realm,frame=doc.querySelector('main')!;frame.getBoundingClientRect=()=>bounds;
 Object.defineProperty(win,'matchMedia',{value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 let camera:THREE.PerspectiveCamera,controls:any,scene:THREE.Scene;const selected:string[]=[],reference=new THREE.Group();reference.add(new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial()));
 const viewer=createApparatusViewer(frame,{loader:{loadAsync:async()=>({scene:reference})},onSelect:(id:string)=>selected.push(id),
 displayFactory:()=>({renderer:{render(s:THREE.Scene){scene=s;},clear(){},setSize(){}},dispose(){}}),
 controlsFactory:(value:THREE.PerspectiveCamera)=>{camera=value;return controls={target:new THREE.Vector3(),minDistance:0,maxDistance:100,addEventListener(){},removeEventListener(){},update(){camera.lookAt(this.target);},dispose(){}};}});
 await viewer.load({model:'test.glb'});viewer.canvas.getBoundingClientRect=()=>bounds;
 return {win,frame,viewer,selected,get camera(){return camera!;},get controls(){return controls;},get scene(){return scene!;},close(){viewer.dispose();realm.close();}};
}
export async function hardwarePicking(){const h=await viewerFixture();try{const results=[];
 for(const scale of [.01,1,10]){const s=snapshot();s.fields=[];s.domain.radiusM=s.domain.radiusM!*scale;s.domain.lengthM=s.domain.lengthM!*scale;s.tracks[0]!.positionsM=s.tracks[0]!.positionsM.map(p=>[p[0]*scale,p[1]*scale,p[2]*scale]);
 h.viewer.updateSurfaceState({status:'ready',snapshot:s},{radius:s.domain.radiusM,length:s.domain.lengthM});h.camera.up.set(0,0,1);h.camera.position.set(.5*scale,2*scale,0);h.controls.target.set(.5*scale,0,0);h.controls.update();h.camera.updateMatrixWorld();
 const view=h.frame.querySelector<HTMLSelectElement>('select[aria-label="3D result layer"]')!;view.value='tracks';view.dispatchEvent(new h.win.Event('change'));
 const projected=new THREE.Vector3(.5*scale,.15*scale,-.1*scale).project(h.camera),before=h.selected.length;
 for(const name of ['pointerdown','pointerup'])h.viewer.canvas.dispatchEvent(new h.win.MouseEvent(name,{clientX:400,clientY:300,button:0}));
 results.push({offset:Math.hypot(projected.x*400,projected.y*300),selections:h.selected.length-before,selected:h.selected.at(-1),state:h.viewer.canvas.dataset.assemblyState});}
 return results;
}finally{h.close();}}
function visibleHits(h:any,assembly:THREE.Object3D,local:THREE.Vector3){assembly.updateWorldMatrix(true,true);const point=local.applyMatrix4(assembly.matrixWorld),ray=new THREE.Raycaster(h.camera.position,point.clone().sub(h.camera.position).normalize());return ray.intersectObject(assembly,true).filter(hit=>{if(!(hit.object as THREE.Mesh).isMesh)return false;for(let n:THREE.Object3D|null=hit.object;n;n=n.parent)if(!n.visible)return false;return true;});}
export async function resetCutaways(){const h=await viewerFixture();try{const hits=[];
 for(const model of ['rotating','icr','centrifuge','doublewell','doublewell-dynamics'])for(const length of [1,2.8]){const s={...snapshot(length),model};h.viewer.updateSurfaceState({status:'ready',snapshot:s},{radius:.2,length,boundary:'open'});h.viewer.reset();const assembly=h.scene.getObjectByName('SI engineering assembly')!;
 for(const local of [[-.01,0,length/2],[.01,0,length/2],[0,.01,length/2]])hits.push(visibleHits(h,assembly,new THREE.Vector3(...local))[0]?.object.userData.fieldId);}
 return hits;
}finally{h.close();}}
export function sampleOutlines(){const realm=browserFrame(),frame=realm.doc.querySelector('main')!,layer=createSurfaceLayer(frame);try{const s=snapshot();layer.update({status:'ready',snapshot:s},{radius:.2,length:1});const overlay=layer.group.getObjectByName('Accepted numerical surfaces')!,mesh=overlay.children[0] as THREE.Mesh,colors=Array.from(mesh.geometry.getAttribute('color').array),control=frame.querySelector<HTMLSelectElement>('select[aria-label="Inspect an exact surface sample"]')!,rows=[];
 for(const index of [1,2,0]){control.value=String(index);control.dispatchEvent(new realm.win.Event('change'));const highlights=layer.group.children.filter(n=>n.name==='Selected surface sample'),outline=highlights[0] as THREE.LineSegments;outline.geometry.computeBoundingBox();rows.push({count:highlights.length,error:Math.abs(outline.geometry.boundingBox!.max.x-[.05,.15,.2][index]!),colors:Array.from(mesh.geometry.getAttribute('color').array),expectedColors:colors,batches:overlay.children.length,hasReadout:frame.textContent!.includes(`${s.fields[0]!.values[index]} V/m`)});}
 layer.update({status:'pending',reason:'Updated inputs'});return {rows,pendingCleared:layer.group.getObjectByName('Selected surface sample')===undefined};
}finally{layer.dispose();realm.close();}}
function target(beamAreaM2=DEFAULT_FUSION_BEAM.beamAreaM2){const source={...DEFAULT_FUSION_BEAM,beamAreaM2,beamCurrentA:0,stoppingModel:'geant4-bragg' as const,materialColumnM2:1e22,exposureS:.001},settings={...DEFAULT_COUPLED_TARGET,depthCells:4,backingCells:2,samples:10,cooldownS:0,maxStepS:.001},result=simulateCoupledTarget(source,settings);return {settings,packet:surfaceState({model:'beam-target',settings,result,acceptedModel:'beam-target',acceptedSettings:settings,selectedState:result.final,source,acceptedSource:source})};}
export function targetOutlines(){const realm=browserFrame(),frame=realm.doc.querySelector('main')!,layer=createSurfaceLayer(frame);try{const {settings,packet}=target();layer.update(packet,{});const field=frame.querySelector<HTMLSelectElement>('select[aria-label="Surface quantity"]')!,rows=[];
 for(const id of ['temperature-film','temperature-backing','tritiumFraction']){field.value=id;field.dispatchEvent(new realm.win.Event('change'));const samples=frame.querySelector<HTMLSelectElement>('select[aria-label="Inspect an exact surface sample"]')!;samples.value='1';samples.dispatchEvent(new realm.win.Event('change'));const outline=layer.group.getObjectByName('Selected surface sample') as THREE.LineSegments,positions=outline.geometry.getAttribute('position'),quantity=(packet as any).snapshot.fields.find((f:any)=>f.id===id),expected=quantity.boundsM.slice(1,3),physical=Array.from({length:8},(_,i)=>positions.getZ(i));const microscope=layer.group.getObjectByName(`Depth microscope: ${quantity.region}`)!,cell=microscope.children[1] as THREE.Mesh;cell.geometry.computeBoundingBox();const box=cell.geometry.boundingBox!.clone().translate(cell.position);rows.push({count:positions.count,minError:Math.abs(Math.min(...physical)-expected[0]),maxError:Math.abs(Math.max(...physical)-expected[1]),contained:Array.from({length:positions.count-8},(_,i)=>box.clone().expandByScalar(1e-8).containsPoint(new THREE.Vector3().fromBufferAttribute(positions,i+8)))});}
 const view=frame.querySelector<HTMLSelectElement>('select[aria-label="3D result layer"]')!;view.value='hardware';view.dispatchEvent(new realm.win.Event('change'));return {status:packet.status,rows,cleared:layer.group.getObjectByName('Selected surface sample')===undefined,microscopeCleared:layer.group.getObjectByName('Depth microscope: film')===undefined};
}finally{layer.dispose();realm.close();}}
export async function targetReset(){const h=await viewerFixture();try{const rows=[];for(const area of [1e-8,.01]){const {settings,packet}=target(area);h.viewer.updateSurfaceState(packet,{});h.viewer.reset();const hits=visibleHits(h,h.scene.getObjectByName('SI engineering assembly')!,new THREE.Vector3(0,0,settings.filmThicknessM*.375)),field=hits.find(hit=>hit.object.userData.fieldId==='temperature-film');rows.push({status:packet.status,field:!!field,blockers:field?hits.filter(hit=>hit.object.userData.fieldId===undefined&&hit.distance<field.distance-1e-8).length:null});}return rows;}finally{h.close();}}
export async function reactorLifecycle(){const realm=browserFrame('<div id="frame"></div>'),{doc,win}=realm,frame=doc.querySelector<HTMLDivElement>('#frame')!;Object.defineProperty(doc,'hidden',{value:false,writable:true});
 const listeners=new Set<()=>void>(),media={matches:false,addEventListener:(_:string,fn:()=>void)=>listeners.add(fn),removeEventListener:(_:string,fn:()=>void)=>listeners.delete(fn)};Object.defineProperty(win,'matchMedia',{value:()=>media});frame.getBoundingClientRect=()=>bounds;
 const frames=new Map<number,FrameRequestCallback>();let next=0;win.requestAnimationFrame=fn=>{const id=++next;frames.set(id,fn);return id;};win.cancelAnimationFrame=id=>{frames.delete(id);};
 const root=new THREE.Group();root.name='SI engineering assembly';for(const [componentId,x]of [['target',.001],['accelerator',-.3]] as const){const mesh=new THREE.Mesh(new THREE.BoxGeometry(.002,.1,.1),new THREE.MeshBasicMaterial());mesh.userData.componentId=componentId;mesh.position.x=x;root.add(mesh);}let scene:THREE.Scene|undefined;
 const viewer=createApparatusViewer(frame,{loader:{loadAsync:async()=>({scene:root})},displayFactory:()=>({renderer:{render(value){scene=value;},clear(){},setSize(){}},dispose(){}}),controlsFactory:camera=>({target:new THREE.Vector3(),minDistance:0,maxDistance:100,addEventListener(){},removeEventListener(){},update(){camera.lookAt(this.target);},dispose(){}})});
 try{const state=sourceMotionState(simulateFusionBeam(DEFAULT_FUSION_BEAM))!;viewer.updateReactorState(state);await viewer.load({model:'beam.glb',reactor:'beam'});
 const positions=()=>Array.from(((scene!.getObjectByName('Live reactor processes')!.children[0] as THREE.Points).geometry.getAttribute('position')).array),frameCounts:number[]=[];
 const advance=(now:number)=>{frameCounts.push(frames.size);const [id,callback]=frames.entries().next().value!;frames.delete(id);callback(now);};advance(0);const initial=positions();for(let i=1;i<=10;i++){viewer.updateReactorState({...state});advance(i*16);}const updated=positions(),beforeHidden=positions();Object.defineProperty(doc,'hidden',{value:true});doc.dispatchEvent(new win.Event('visibilitychange'));const hiddenFrames=frames.size;
 Object.defineProperty(doc,'hidden',{value:false});doc.dispatchEvent(new win.Event('visibilitychange'));advance(10000);const resumed=positions();advance(10016);const movedAfterResume=positions();media.matches=true;for(const listener of listeners)listener();advance(10032);const reducedFrames=frames.size;media.matches=false;for(const listener of listeners)listener();const restoredFrames=frames.size;viewer.setActive(false);const inactiveFrames=frames.size;viewer.setActive(true);const activeFrames=frames.size;viewer.dispose();return {frameCounts,initial,updated,beforeHidden,resumed,movedAfterResume,hiddenFrames,reducedFrames,restoredFrames,inactiveFrames,activeFrames,disposedFrames:frames.size,listeners:listeners.size};
 }finally{viewer.dispose();realm.close();}}
const flush=async()=>{for(let i=0;i<60;i++)await Promise.resolve();};
const direction=(pose:any)=>new THREE.Vector3(...pose.position).sub(new THREE.Vector3(...pose.target)).normalize();
const poseErrors=(actual:any,expected:any)=>['position','target','up'].map(key=>new THREE.Vector3(...actual[key]).distanceTo(new THREE.Vector3(...expected[key])));
async function fuelFixture(){
 document.body.innerHTML='<main></main>';const doc=document,oldMedia=window.matchMedia;window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}} as unknown as MediaQueryList);
 let size={width:1000,height:600};const viewers:any[]=[],graphics=[{...viewerModule,createApparatusViewer:(frame:any,options:any)=>{frame.getBoundingClientRect=()=>({...size,left:0,top:0,right:size.width,bottom:size.height,x:0,y:0,toJSON(){}});const viewer=createApparatusViewer(frame,{...options,displayFactory:()=>({renderer:{render(scene:THREE.Scene,camera:THREE.Camera){scene.updateMatrixWorld(true);camera.updateMatrixWorld();},clear(){},setSize(){}},dispose(){}}),controlsFactory:(camera:THREE.Camera,canvas:HTMLCanvasElement)=>new OrbitControls(camera,canvas)});viewers.push(viewer);return viewer;}},geometry] as const;
 const ui=setupFuelCentrifuge({document:doc,loadGraphics:async()=>graphics,request:async(r:any)=>{const result=simulateFuelCentrifuge(r.config,r.operation?.events);return {result:{...result,transport:simulateFuelOperation(result,r.operation,{},r.resume)},producingCode:null};}} as Parameters<typeof setupFuelCentrifuge>[0]);
 ui.setActive(true);await flush();return {ui,doc,viewers,change(id:string,value:string|number){const n=doc.getElementById(id) as HTMLInputElement;n.value=String(value);n.dispatchEvent(new Event('input',{bubbles:true}));},resize(width:number,height:number){size={width,height};for(const viewer of viewers)viewer.resize();},close(){ui.dispose();window.matchMedia=oldMedia;}};
}
export async function automaticPortrait(){const f=await fuelFixture();try{const ready=!!f.ui.latest,viewers=f.viewers.length,initialError=direction(f.viewers[0].cameraPose()).distanceTo(new THREE.Vector3(.55,1.25,.8).normalize());f.change('fuel-magneticT',.6);await f.ui.run();await flush();f.resize(320,740);return {ready,viewers,initialError,portraitError:direction(f.viewers[0].cameraPose()).distanceTo(new THREE.Vector3(1,.65,.45).normalize())};}finally{f.close();}}
export async function ownedCameraRefresh(){const f=await fuelFixture();try{f.viewers[0].setCamera({position:[.4,.8,.6],target:[.1,0,0],up:[0,1,0]});const before=f.viewers[0].cameraPose();f.change('fuel-magneticT',.6);await f.ui.run();await flush();const reloadErrors=poseErrors(f.viewers[0].cameraPose(),before);f.resize(320,740);const portraitError=direction(f.viewers[0].cameraPose()).distanceTo(direction(before));f.resize(1000,600);return {reloadErrors,portraitError,restoredErrors:poseErrors(f.viewers[0].cameraPose(),before)};}finally{f.close();}}
export async function pinnedCamera(){const f=await fuelFixture();try{f.doc.querySelector<HTMLButtonElement>('[aria-label="Pin accepted experiment as comparison A"]')!.click();await flush();f.change('fuel-radiusM',.2);await f.ui.run();await flush();f.resize(320,740);return {viewers:f.viewers.length,errors:poseErrors(f.viewers[1].cameraPose(),f.viewers[0].cameraPose())};}finally{f.close();}}

export async function reactorPreloadLifecycle(){
 const realm=browserFrame(),{win,doc}=realm,frame=doc.querySelector<HTMLElement>('main')!,frames=new Map<number,FrameRequestCallback>();let next=0;
 Object.defineProperty(doc,'hidden',{value:false});
 win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}} as unknown as MediaQueryList);
 win.requestAnimationFrame=fn=>{frames.set(++next,fn);return next;};win.cancelAnimationFrame=id=>{frames.delete(id);};frame.getBoundingClientRect=()=>bounds;
 const root=new THREE.Group();root.name='SI engineering assembly';
 for(const [id,x,depth]of [['target',.0000005,.000001],['accelerator',-.3,.02]] as const){const mesh=new THREE.Mesh(new THREE.BoxGeometry(depth,.12,.12),new THREE.MeshBasicMaterial());mesh.userData.componentId=id;mesh.position.x=x;root.add(mesh);}
 const previous=globalThis.ResizeObserver;globalThis.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
 const viewer=createApparatusViewer(frame,{loader:{loadAsync:async()=>({scene:root})},displayFactory:()=>({renderer:{render(){},clear(){},setSize(){}},dispose(){}}),controlsFactory:camera=>({target:new THREE.Vector3(),minDistance:0,maxDistance:100,addEventListener(){},removeEventListener(){},update(){camera.lookAt(this.target);},dispose(){}})});
 try{
  const state=sourceMotionState(simulateFusionBeam(DEFAULT_FUSION_BEAM))!;viewer.updateReactorState(state);await viewer.load({model:'beam.glb',reactor:'beam'});
  const counts=[frames.size],basis=frame.querySelector<HTMLElement>('.reactor-processes')!.dataset.basis;
  viewer.setActive(false);counts.push(frames.size);viewer.setActive(true);counts.push(frames.size);
  const beforeDraws:number[]=[];const draw=()=>{beforeDraws.push(frames.size);const [id,callback]=frames.entries().next().value!;frames.delete(id);callback(0);};
  viewer.setPending(true);draw();counts.push(frames.size);viewer.setPending(false);counts.push(frames.size);
  viewer.updateReactorState(null);draw();counts.push(frames.size);viewer.updateReactorState(state);counts.push(frames.size);
  viewer.dispose();counts.push(frames.size);return {basis,counts,beforeDraws,children:frame.children.length};
 }finally{viewer.dispose();globalThis.ResizeObserver=previous;realm.close();}
}

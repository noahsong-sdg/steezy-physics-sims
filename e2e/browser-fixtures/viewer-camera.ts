import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createApparatusViewer,type ViewerRepresentation} from '../../src/studies/marathon/view/apparatus-viewer.js';
import type {SurfaceSnapshot} from '../../src/studies/marathon/view/surface-state.js';

const desktop=[0,1,.65] as const,portrait=[1,.65,.45] as const;
async function cameraFixture({width=1000,height=600,optIn=true,pending=false}={}){
 const frame=document.createElement('main');document.body.append(frame);
 let size={width,height};
 frame.getBoundingClientRect=()=>({...size,left:0,top:0,right:size.width,bottom:size.height,x:0,y:0,toJSON(){}});
 const previous=globalThis.ResizeObserver;
 globalThis.ResizeObserver=class {observe(){}unobserve(){}disconnect(){}};
 let scene:THREE.Scene,camera:THREE.PerspectiveCamera,controls:OrbitControls;
 const events:unknown[]=[],representations:ViewerRepresentation[]=[],reference=new THREE.Group();
 reference.add(new THREE.Mesh(new THREE.BoxGeometry(...(pending?[1,.18,.18]:[4,.4,.4]) as [number,number,number]),new THREE.MeshStandardMaterial()));
 const viewer=createApparatusViewer(frame,{
  loader:{loadAsync:async()=>({scene:reference})},onCamera:pose=>events.push(pose),onRepresentation:value=>representations.push(value),
  displayFactory:()=>({renderer:{render(value,c){scene=value;camera=c;scene.updateMatrixWorld(true);camera.updateMatrixWorld();},clear(){},setSize(){}},dispose(){}}),
  controlsFactory:(c,canvas)=>{camera=c;controls=new OrbitControls(c,canvas);return controls;}
 });
 await viewer.load(pending?{model:'reference.glb'}:{model:'centrifuge',modelCamera:{position:[...desktop],target:[0,0,0],up:[0,1,0],...(optIn?{portraitPosition:[...portrait]}:{})}});
 return {viewer,frame,reference,events,representations,get camera(){return camera!;},get controls(){return controls!;},get assembly(){return scene!.getObjectByName('SI engineering assembly')!;},
  resize(width:number,height:number){size={width,height};viewer.resize();},
  dispose(){viewer.dispose();frame.remove();globalThis.ResizeObserver=previous;}};
}
type CameraFixture=Awaited<ReturnType<typeof cameraFixture>>;
const direction=(h:CameraFixture)=>h.camera.position.clone().sub(h.controls.target).normalize();
const directionError=(h:CameraFixture,expected:readonly number[])=>direction(h).distanceTo(new THREE.Vector3(...expected as [number,number,number]).normalize());
function projectedCorners(h:CameraFixture){
 const b=new THREE.Box3().setFromObject(h.reference),corners:number[][]=[];
 for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])corners.push(new THREE.Vector3(x,y,z).project(h.camera).toArray());
 return corners;
}

export async function portraitFit(){
 const h=await cameraFixture({width:320,height:740});
 try{
  const radius=new THREE.Box3().setFromObject(h.reference).getBoundingSphere(new THREE.Sphere()).radius;
  const horizontal=2*Math.atan(Math.tan(THREE.MathUtils.degToRad(h.camera.fov)/2)*320/740);
  return {directionError:directionError(h,portrait),corners:projectedCorners(h),distanceRatio:h.camera.position.distanceTo(h.controls.target)/(1.12*radius/Math.sin(horizontal/2)),events:h.events};
 }finally{h.dispose();}
}
export async function portraitRoundTrip(){
 const h=await cameraFixture();
 try{
  const start=h.camera.position.clone(),initialDirectionError=directionError(h,desktop);
  h.resize(320,740);const portraitDirectionError=directionError(h,portrait),corners=projectedCorners(h);
  h.resize(1000,600);
  return {initialDirectionError,portraitDirectionError,corners,finalDirectionError:directionError(h,desktop),positionError:h.camera.position.distanceTo(start),events:h.events};
 }finally{h.dispose();}
}
export async function userCameraRoundTrip(){
 const h=await cameraFixture();
 try{
  h.viewer.setCamera({position:[.7,2,1.3],target:[.2,.03,.01],up:[0,1,0]});
  const before=h.camera.position.clone(),target=h.controls.target.clone(),orbit=direction(h);
  h.resize(320,740);const narrowOrbitError=direction(h).distanceTo(orbit),narrowTargetError=h.controls.target.distanceTo(target);
  h.resize(1000,600);const positionError=h.camera.position.distanceTo(before),targetError=h.controls.target.distanceTo(target),events=[...h.events];
  h.viewer.reset();h.viewer.canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));const changed=direction(h);
  h.resize(320,740);
  return {narrowOrbitError,narrowTargetError,positionError,targetError,events,keyboardOrbitError:direction(h).distanceTo(changed)};
 }finally{h.dispose();}
}
export async function componentCamera(){
 const h=await cameraFixture();
 try{
  h.viewer.focus('missing');h.resize(320,740);const missingDirectionError=directionError(h,portrait);
  h.viewer.reset();h.reference.children[0]!.userData.componentId='vessel';h.viewer.focus('vessel');const orbit=direction(h),target=h.controls.target.clone();
  h.resize(1000,600);
  return {missingDirectionError,focusedOrbitError:direction(h).distanceTo(orbit),focusedTargetError:h.controls.target.distanceTo(target)};
 }finally{h.dispose();}
}
export async function legacyPortrait(){
 const h=await cameraFixture({optIn:false});
 try{h.resize(320,740);return {directionError:directionError(h,desktop),corners:projectedCorners(h)};}finally{h.dispose();}
}

function snapshot(radiusM=.2,lengthM=1):SurfaceSnapshot {
 return {model:'rotating',timeS:0,domain:{kind:'cylinder',radiusM,lengthM},
  fields:[{id:'electric-radial',coordinate:'radius',measure:'point',region:'plasma',positionsM:[0,radiusM/2,radiusM],values:[0,1,2],domain:[0,2],unit:'V/m',label:'E',scope:'Prescribed field'}],
  counts:[],scalars:[],unsupported:[],impacts:[],tracks:[]};
}
export async function pendingRetainsCamera(){
 const h=await cameraFixture({pending:true});
 try{
  const first=snapshot();h.viewer.updateSurfaceState({status:'ready',snapshot:first});
  const hardware=h.assembly.getObjectByName('engineering-rotating')!,field=h.assembly.getObjectByName('Accepted numerical surfaces')!.children[0] as THREE.Mesh;
  let fieldDisposals=0,hardwareDisposals=0;
  field.geometry.addEventListener('dispose',()=>fieldDisposals++);
  hardware.traverse(node=>{if(node instanceof THREE.Mesh)node.geometry.addEventListener('dispose',()=>hardwareDisposals++);});
  h.viewer.setCamera({position:[.8,.7,.6],target:[.1,0,.02],up:[0,0,-1]});const pose=h.viewer.cameraPose(),cycles=[];
  for(let timeS=1;timeS<=2;timeS++){
   h.viewer.setPending(true);
   const pending={pose:h.viewer.cameraPose(),referenceVisible:h.reference.visible,sameHardware:h.assembly.getObjectByName('engineering-rotating')===hardware,numericalPresent:!!h.assembly.getObjectByName('Accepted numerical surfaces'),samplePresent:!!h.assembly.getObjectByName('Selected surface sample'),representation:h.representations.at(-1),selectsHidden:[...h.frame.querySelectorAll('select')].every(select=>select.hidden),hasStaleUnit:h.frame.querySelector('.apparatus-state')!.textContent!.includes('V/m')};
   h.viewer.updateSurfaceState({status:'ready',snapshot:{...first,timeS}});
   cycles.push({pending,accepted:{pose:h.viewer.cameraPose(),sameHardware:h.assembly.getObjectByName('engineering-rotating')===hardware,representation:h.representations.at(-1)}});
  }
  const beforeDispose={fieldDisposals,hardwareDisposals};h.viewer.dispose();
  return {pose,cycles,beforeDispose,hardwareDisposals,remainingChildren:h.frame.children.length};
 }finally{h.dispose();}
}
export async function dimensionChangeRefits(){
 const h=await cameraFixture({pending:true});
 try{
  h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()});const hardware=h.assembly.getObjectByName('engineering-rotating')!;
  h.viewer.setCamera({position:[.8,.7,.6],target:[.1,0,.02]});const before=h.viewer.cameraPose();
  h.viewer.setPending(true);h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot(.4,2)});
  return {sameHardware:h.assembly.getObjectByName('engineering-rotating')===hardware,before,after:h.viewer.cameraPose(),referenceVisible:h.reference.visible,status:h.representations.at(-1)?.status};
 }finally{h.dispose();}
}
export async function invalidClearsGeometry(){
 const h=await cameraFixture({pending:true});
 try{
  h.viewer.setPending(true);const initial={referenceVisible:h.reference.visible,assemblyChildren:h.assembly.children.length},cycles=[];
  for(const packet of [{status:'invalid',reason:'Rejected inputs'} as const,null]){
   h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()});const hardware=h.assembly.getObjectByName('engineering-rotating');
   h.viewer.setPending(true);h.viewer.updateSurfaceState(packet);
   const cleared={referenceVisible:h.reference.visible,assemblyChildren:h.assembly.children.length,numerical:h.representations.at(-1)?.numerical};
   h.viewer.updateSurfaceState({status:'ready',snapshot:snapshot()});cycles.push({cleared,sameHardware:h.assembly.getObjectByName('engineering-rotating')===hardware});
  }
  return {initial,cycles};
 }finally{h.dispose();}
}

import * as THREE from 'three';
import {fixture} from './viewer-frame-base.js';

export async function animationClock(){
 const h=await fixture(),elapsed:number[]=[],queued:number[]=[];
 try{
  h.viewer.setAnimation((dt:number)=>elapsed.push(dt));queued.push(h.frames.size);
  h.step(100);h.step(116);const initial=[...elapsed];h.visibility(true);queued.push(h.frames.size);h.visibility(false);queued.push(h.frames.size);
  h.step(5000);h.step(5016);const resumed=[...elapsed];
  h.viewer.setAnimation(null);queued.push(h.frames.size);h.viewer.setAnimation(()=>{});queued.push(h.frames.size);
  await h.viewer.load({model:'replacement.glb'});queued.push(h.frames.size);h.viewer.setAnimation(()=>{});h.viewer.dispose();queued.push(h.frames.size);
  return {initial,resumed,queued};
 }finally{h.dispose();}
}
export async function instancedDisposal(){
 const h=await fixture(),mesh=new THREE.InstancedMesh(new THREE.SphereGeometry(.001),new THREE.MeshStandardMaterial(),4);
 try{
  let instances=0,geometries=0,materials=0;mesh.addEventListener('dispose',()=>instances++);mesh.geometry.addEventListener('dispose',()=>geometries++);mesh.material.addEventListener('dispose',()=>materials++);
  h.reference.add(mesh);await h.viewer.load({model:'replacement.glb'});const replacement={instances,geometries,materials};mesh.removeFromParent();h.viewer.dispose();return {replacement,instances};
 }finally{h.dispose();}
}
export async function dimensionProvenance(){
 const h=await fixture();
 try{
  const note=h.frame.querySelector<HTMLOutputElement>('.apparatus-scale-note')!;
  await h.viewer.load({model:'assumed.glb',scaleLabel:'Assumed dimensions'});const assumed={hidden:note.hidden,text:note.textContent,hasScale:!!h.frame.querySelector('.apparatus-scale'),hasPerson:!!h.scene.getObjectByName('5 foot 9 scale person')};
  const next=h.viewer.load({model:'paper.glb',scaleLabel:'Paper model · R 4.2 m'}),pending=note.hidden;await next;const paper={hidden:note.hidden,text:note.textContent};
  await h.viewer.load({model:'unlabelled.glb'});const unlabelled={hidden:note.hidden,text:note.textContent};h.reference.clear();const empty=await h.viewer.load({model:'empty.glb',scaleLabel:'Must not appear'});return {assumed,pending,paper,unlabelled,empty,emptyHidden:note.hidden};
 }finally{h.dispose();}
}
export async function componentFraming(){
 const h=await fixture();
 try{
  const initial=h.viewer.cameraPose();h.viewer.focus('vessel',{animate:true});const started={frames:h.frames.size,pose:h.viewer.cameraPose()};h.step(100);h.step(275);const moving=h.viewer.cameraPose();h.step(450);const ended=h.frames.size,focused=h.viewer.cameraPose();
  h.viewer.reset();h.viewer.focus('vessel',{animate:true});h.step(500);h.step(600);h.viewer.canvas.dispatchEvent(new h.win.WheelEvent('wheel'));const interrupted=h.frames.size;
  Object.defineProperty(h.win,'matchMedia',{value:()=>({matches:true}),configurable:true});h.viewer.reset();h.viewer.focus('vessel',{animate:true});h.step(700);const reduced={frames:h.frames.size,pose:h.viewer.cameraPose()};
  Object.defineProperty(h.win,'matchMedia',{value:()=>({matches:false}),configurable:true});h.viewer.reset();h.viewer.focus('vessel',{animate:true});h.visibility(true);return {initial,started,moving,ended,focused,interrupted,reduced,hiddenFrames:h.frames.size};
 }finally{h.dispose();}
}
export async function nonPickableTracers(){
 const h=await fixture();
 try{
  const overlay=new THREE.Group();overlay.userData.nonPickable=true;const p=h.camera.position.clone().normalize().multiplyScalar(.3),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p.toArray(),3));
  const points=new THREE.Points(geometry,new THREE.PointsMaterial({size:8}));points.userData.componentId='motion';overlay.add(points);h.reference.add(overlay);h.click(500,300);return h.selected;
 }finally{h.dispose();}
}
export async function pickingPruning(){
 const h=await fixture();
 try{
  const hidden=new THREE.Group(),excluded=new THREE.Group(),line=new THREE.Line();hidden.visible=false;excluded.userData.nonPickable=true;const meshes=[new THREE.Mesh(),new THREE.Mesh()];hidden.add(meshes[0]!);excluded.add(meshes[1]!);
  let calls=0;for(const node of [...meshes,line])node.raycast=()=>{calls++;};h.reference.add(hidden,excluded,line);h.click(500,300);const pruned={calls,selection:h.selected.at(-1)};
  hidden.visible=true;delete excluded.userData.nonPickable;h.click(500,300);return {pruned,activeCalls:calls};
 }finally{h.dispose();}
}
export async function hoverLifecycle(){
 const hover:unknown[]=[],h=await fixture({onHover:(hit:unknown)=>hover.push(hit)});
 try{
  const body=h.reference.children[0]!;let raycasts=0;const original=body.raycast;body.raycast=function(ray,hits){raycasts++;original.call(this,ray,hits);};
  function move(x:number){const event=new h.win.MouseEvent('pointermove',{clientX:x,clientY:300});Object.defineProperty(event,'pointerId',{value:1});h.viewer.canvas.dispatchEvent(event);}
  for(let x=450;x<=500;x++)move(x);move(100);const queued={raycasts,hover:hover.length,frames:h.frames.size};h.step(16);const first={raycasts,hover:[...hover]};
  move(500);h.step(32);const second={raycasts,hasHit:!!hover[1]};move(500);await h.viewer.load({model:'replacement.glb'});h.step(48);const replaced=hover.length;
  move(500);h.viewer.dispose();const disposedFrames=h.frames.size;h.step(64);return {queued,first,second,replaced,disposedFrames,disposedHover:hover.length};
 }finally{h.dispose();}
}
export async function dragOwnership(){
 const events:string[]=[],h=await fixture({onDrag:({phase}:any)=>{events.push(phase);return phase==='start';}});
 try{
  function pointer(type:string,id=1){const event=new h.win.MouseEvent(type,{clientX:500,clientY:300,button:0});Object.defineProperty(event,'pointerId',{value:id});h.viewer.canvas.dispatchEvent(event);}
  pointer('pointerdown');const disabled=!h.controls.enabled;pointer('pointermove',2);pointer('pointerup',2);const foreign=[...events];pointer('pointermove');h.viewer.canvas.dispatchEvent(new h.win.KeyboardEvent('keydown',{key:'Escape'}));const escaped={events:[...events],enabled:h.controls.enabled};
  const cancelled=[];for(const type of ['pointercancel','lostpointercapture']){pointer('pointerdown');pointer(type);cancelled.push({event:events.at(-1),enabled:h.controls.enabled});}
  pointer('pointerdown');pointer('pointerup');return {disabled,foreign,escaped,cancelled,last:events.at(-1),ends:events.filter(phase=>phase==='end').length};
 }finally{h.dispose();}
}
export async function cameraSynchronization(){
 const cameras:any[]=[],h=await fixture({onCamera:(pose:any)=>cameras.push(pose),pickFilter:()=>false});
 try{
  const before=cameras.length,pose={position:[.5,1,.6] as [number,number,number],target:[.02,0,0] as [number,number,number]};h.viewer.setCamera(pose);const applied={positionError:new THREE.Vector3(...h.viewer.cameraPose().position).distanceTo(new THREE.Vector3(...pose.position)),target:h.viewer.cameraPose().target,callbacks:cameras.length-before};
  h.viewer.canvas.dispatchEvent(new h.win.KeyboardEvent('keydown',{key:'ArrowRight'}));const keyboardCallbacks=cameras.length-before;h.click(500,300);return {applied,keyboardCallbacks,selected:h.selected};
 }finally{h.dispose();}
}
export async function contextIsolation(){
 const plain=await fixture(),room=await fixture();
 try{
  const context=new THREE.Group(),nested=new THREE.Group();context.userData={viewContext:true,nonPickable:true};context.add(nested);room.reference.add(context);
  const material=new THREE.MeshStandardMaterial(),floor=new THREE.Mesh(new THREE.BoxGeometry(100,1,100),material);floor.position.y=-10;floor.userData.componentId='vessel';nested.add(floor);
  for(const h of [plain,room]){const coil=new THREE.Mesh(new THREE.BoxGeometry(.1,.3,.3),new THREE.MeshStandardMaterial());coil.userData.componentId='coils';h.reference.add(coil);h.viewer.select('vessel');h.viewer.focus('vessel');h.step(100);}
  const poses={room:room.viewer.cameraPose(),plain:plain.viewer.cameraPose()},materials=[floor.material===material];room.viewer.explode('coils');room.step(200);room.step(650);materials.push(floor.material===material);room.viewer.select(null);room.step(700);materials.push(floor.material===material);return {poses,materials};
 }finally{room.dispose();plain.dispose();}
}

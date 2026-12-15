import * as THREE from 'three';
import {createApparatusViewer,componentId,type ViewerControls} from '../../src/studies/marathon/view/apparatus-viewer.js';

function model(id:string){
 const root=new THREE.Group(),group=new THREE.Group(),geometry=new THREE.BoxGeometry(1,1,1),material=new THREE.MeshStandardMaterial({color:0x445566,metalness:.6,roughness:.3}),texture=new THREE.Texture();
 material.map=texture;group.userData.componentId=id;const mesh=new THREE.Mesh(geometry,material);group.add(mesh);root.add(group);
 const disposal={geometry:0,material:0,texture:0};geometry.addEventListener('dispose',()=>disposal.geometry++);material.addEventListener('dispose',()=>disposal.material++);texture.addEventListener('dispose',()=>disposal.texture++);
 return {scene:root,mesh,material,disposal};
}
function deferred(){let resolve!:(value:ReturnType<typeof model>)=>void,reject!:(error:Error)=>void;const promise=new Promise<ReturnType<typeof model>>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(loader:{loadAsync:(url:string)=>Promise<{scene:THREE.Group}>}){
 const iframe=document.createElement('iframe');document.body.append(iframe);const win=iframe.contentWindow! as Window&typeof globalThis,frame=win.document.createElement('main');win.document.body.append(frame);
 let frameId=0;const frames=new Map<number,FrameRequestCallback>();win.requestAnimationFrame=fn=>{frames.set(++frameId,fn);return frameId;};win.cancelAnimationFrame=id=>{frames.delete(id);};
 let size={width:800,height:600};const bounds=()=>({...size,left:0,top:0,right:size.width,bottom:size.height,x:0,y:0,toJSON(){}});frame.getBoundingClientRect=bounds;
 const old=globalThis.ResizeObserver;let disconnected=0;globalThis.ResizeObserver=class{observe(){}unobserve(){}disconnect(){disconnected++;}};
 let camera!:THREE.PerspectiveCamera,scene!:THREE.Scene,rendered=0,displayDisposed=0,controlsDisposed=0;const sizes:unknown[][]=[],selected:string[]=[],errors:unknown[]=[];
 const controls:ViewerControls={target:new THREE.Vector3(),minDistance:0,maxDistance:Infinity,update(){camera.lookAt(this.target);},addEventListener(){},removeEventListener(){},dispose(){controlsDisposed++;}};
 const viewer=createApparatusViewer(frame,{loader,onSelect:id=>selected.push(id),onError:error=>errors.push(error),displayFactory:()=>({renderer:{render(value){scene=value;rendered++;},clear(){},setSize(...args){sizes.push(args);}},dispose(){displayDisposed++;}}),controlsFactory:value=>{camera=value;return controls;}});
 viewer.canvas.getBoundingClientRect=bounds;
 const key=(key:string)=>{const event=new win.KeyboardEvent('keydown',{key,cancelable:true});viewer.canvas.dispatchEvent(event);return event.defaultPrevented;};
 const click=(drag=0)=>{viewer.canvas.dispatchEvent(new win.PointerEvent('pointerdown',{pointerId:1,isPrimary:true,button:0,clientX:400,clientY:300}));if(drag)viewer.canvas.dispatchEvent(new win.PointerEvent('pointermove',{pointerId:1,isPrimary:true,clientX:400+drag,clientY:300}));viewer.canvas.dispatchEvent(new win.PointerEvent('pointerup',{pointerId:1,isPrimary:true,clientX:400+drag,clientY:300}));};
 return {viewer,frame,controls,key,click,selected,errors,sizes,win,resize(width:number,height:number){size={width,height};viewer.resize();},step(){const callbacks=[...frames.values()];frames.clear();for(const fn of callbacks)fn(0);},dispose(){viewer.dispose();iframe.remove();globalThis.ResizeObserver=old;},get camera(){return camera;},get scene(){return scene;},get rendered(){return rendered;},get displayDisposed(){return displayDisposed;},get controlsDisposed(){return controlsDisposed;},get disconnected(){return disconnected;}};
}
export async function latestModel(){
 const a=deferred(),b=deferred(),first=model('first'),second=model('second'),h=harness({loadAsync:url=>url==='a.glb'?a.promise:b.promise});
 try{const pendingA=h.viewer.load({model:'a.glb'}),pendingB=h.viewer.load({model:'b.glb'});b.resolve(second);const accepted=await pendingB;a.resolve(first);const stale=await pendingA;
  const loaded={accepted,stale,hasSecond:h.scene.children.includes(second.scene),hasFirst:h.scene.children.includes(first.scene),first:{...first.disposal},second:{...second.disposal}};h.viewer.dispose();h.viewer.dispose();
  return {loaded,disposed:{second:{...second.disposal},display:h.displayDisposed,controls:h.controlsDisposed,observer:h.disconnected}};
 }finally{h.dispose();}
}
export async function currentError(){
 const old=deferred(),current=deferred(),asset=model('retry');let calls=0;const h=harness({loadAsync:()=>++calls===1?old.promise:calls===2?current.promise:Promise.resolve(asset)});
 try{const a=h.viewer.load({model:'old.glb'}),b=h.viewer.load({model:'current.glb'});old.reject(new Error('obsolete'));const stale=await a,oldErrors=h.errors.length;current.reject(new Error('current'));const failed=await b,currentErrors=h.errors.length,failureStatus=h.frame.querySelector('[role=status]')!.textContent;
  const retried=await h.viewer.load({model:'retry.glb'});return {stale,oldErrors,failed,currentErrors,failureStatus,retried,retryStatus:h.frame.querySelector('[role=status]')!.textContent,images:h.frame.querySelectorAll('img').length};
 }finally{h.dispose();}
}
export async function lateResult(){
 const pending=deferred(),late=model('late'),h=harness({loadAsync:()=>pending.promise});
 try{const loading=h.viewer.load({model:'late.glb'});h.viewer.dispose();pending.resolve(late);return {accepted:await loading,disposal:{...late.disposal},afterDispose:await h.viewer.load({model:'disposed.glb'})};}finally{h.dispose();}
}
export async function emptyGeometry(){const h=harness({loadAsync:async()=>({scene:new THREE.Group()})});try{return {accepted:await h.viewer.load({model:'empty.glb'}),errors:h.errors.length};}finally{h.dispose();}}
export async function materialPicking(){
 const asset=model('target'),h=harness({loadAsync:async()=>asset});
 try{await h.viewer.load({model:'target.glb'});const id=componentId(asset.mesh),unidentified=componentId(new THREE.Object3D());h.viewer.select('target');const highlighted=asset.mesh.material,cloned=highlighted!==asset.material,mapPreserved=highlighted.map===asset.material.map;let highlightDisposed=0;highlighted.addEventListener('dispose',()=>highlightDisposed++);h.viewer.select('missing');
  const restored=asset.mesh.material===asset.material,originalDisposal={material:asset.disposal.material,texture:asset.disposal.texture};h.click(6);const dragged=[...h.selected];h.click();const picked=[...h.selected];asset.scene.visible=false;h.click();return {id,unidentified,cloned,mapPreserved,highlightDisposed,restored,originalDisposal,dragged,picked,hidden:[...h.selected]};
 }finally{h.dispose();}
}
export async function cameraControls(){
 const h=harness({loadAsync:async()=>model('body')});
 try{await h.viewer.load({model:'body.glb'});const initial=h.camera.position.clone(),distance=()=>h.camera.position.distanceTo(h.controls.target),initialView={aspect:h.camera.aspect,size:h.sizes.at(-1),near:h.camera.near};const arrowPrevented=h.key('ArrowLeft'),rotation=h.camera.position.distanceTo(initial);h.viewer.reset();const resetError=h.camera.position.distanceTo(initial),before=distance();h.key('+');const zoomed=distance();h.key('-');const zoomResetError=Math.abs(distance()-before);
  for(let i=0;i<100;i++)h.key('+');const minimum={distance:distance(),bound:h.controls.minDistance};for(let i=0;i<100;i++)h.key('-');const maximum={distance:distance(),bound:h.controls.maxDistance};const otherPrevented=h.key('a'),beforeRestore=h.rendered;h.viewer.canvas.dispatchEvent(new h.win.Event('webglcontextrestored'));h.step();const restoredDraws=h.rendered-beforeRestore,renders=h.rendered;h.viewer.dispose();h.key('ArrowRight');h.viewer.canvas.dispatchEvent(new h.win.Event('webglcontextrestored'));
  return {initialView,arrowPrevented,rotation,resetError,before,zoomed,zoomResetError,minimum,maximum,otherPrevented,restoredDraws,disposedDraws:h.rendered-renders,children:h.frame.children.length};
 }finally{h.dispose();}
}
export async function presentationFit(){
 const h=harness({loadAsync:async()=>model('body')});
 try{await h.viewer.load({model:'body.glb'});const distance=()=>h.camera.position.distanceTo(h.controls.target),original=distance();await h.viewer.load({model:'body.glb',modelCamera:{fitScale:.78}});const scale=distance()/original,fitted=distance();h.key('+');const relative=distance()/fitted;h.resize(390,740);const resized=distance();h.viewer.reset();const restoredRelative=resized/distance(),vertical=THREE.MathUtils.degToRad(h.camera.fov),horizontal=2*Math.atan(Math.tan(vertical/2)*390/740),expected=.9*1.12*Math.sqrt(3)/2/Math.sin(Math.min(vertical,horizontal)/2);return {scale,relative,restoredRelative,fitRatio:distance()/expected};}finally{h.dispose();}
}

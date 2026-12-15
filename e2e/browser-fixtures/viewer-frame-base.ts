import type {SurfaceSnapshot} from '../../src/studies/marathon/view/surface-state.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createApparatusViewer,screenSpacePointHit,type ApparatusViewer,type ViewerRenderer} from '../../src/studies/marathon/view/apparatus-viewer.js';

export const snapshot=():SurfaceSnapshot=>({model:'rotating',domain:{kind:'cylinder',radiusM:.2,lengthM:1},timeS:0,
 fields:[{id:'electric-radial',coordinate:'radius',measure:'point',region:'plasma',positionsM:[0,.1,.2],values:[0,1,2],domain:[0,2],unit:'V/m',label:'E',scope:'Prescribed field'}],
 counts:[],scalars:[],unsupported:[],impacts:[],tracks:[]});
export async function fixture(options:any={},beforeLoad?:(viewer:ApparatusViewer)=>void,preparation?:{compileAsync:NonNullable<ViewerRenderer['compileAsync']>;defer:boolean}){
 const iframe=document.createElement('iframe');document.body.append(iframe);
 const win=iframe.contentWindow! as Window & typeof globalThis;win.document.body.innerHTML='<main></main>';
 const frame=win.document.querySelector('main')!;
 Object.defineProperty(win,'matchMedia',{value:()=>({matches:false}),configurable:true});
 let hidden=false,rafId=0;const frames=new Map<number,FrameRequestCallback>();
 Object.defineProperty(win.document,'hidden',{get:()=>hidden,configurable:true});
 win.requestAnimationFrame=fn=>{frames.set(++rafId,fn);return rafId;};win.cancelAnimationFrame=id=>{frames.delete(id);};
 let size={width:1000,height:600};const bounds=()=>({...size,left:0,top:0,right:size.width,bottom:size.height,x:0,y:0,toJSON(){}});
 frame.getBoundingClientRect=bounds;const previous=(globalThis as any).ResizeObserver;
 (globalThis as any).ResizeObserver=class{observe(){}disconnect(){}};
 let scene:THREE.Scene,camera:THREE.PerspectiveCamera,controls:OrbitControls,renders=0,renderedCamera:number[]=[];const history:OrbitControls[]=[],selected:string[]=[],representations:any[]=[];
 const reference=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(1,.18,.18),new THREE.MeshStandardMaterial());
 body.userData.componentId='vessel';reference.add(body);
 const viewer=createApparatusViewer(frame,{...options,loader:{loadAsync:async()=>({scene:reference})},onSelect:(id:string)=>selected.push(id),onRepresentation:(v:any)=>representations.push(v),
  displayFactory:()=>({renderer:{compileAsync:preparation?.compileAsync,render(s:THREE.Scene,c:THREE.PerspectiveCamera){renders++;scene=s;camera=c;s.updateMatrixWorld(true);c.updateMatrixWorld();renderedCamera=[...c.matrixWorld.elements,...c.projectionMatrix.elements];},clear(){},setSize(){}},dispose(){}}),
  controlsFactory:(c:THREE.PerspectiveCamera,canvas:HTMLCanvasElement)=>{
   canvas.setPointerCapture=()=>{};canvas.releasePointerCapture=()=>{};
   camera=c;controls=new OrbitControls(c,canvas);history.push(controls);return controls;
  }});
 const dispose=()=>{viewer.dispose();iframe.remove();(globalThis as any).ResizeObserver=previous;};
 viewer.canvas.getBoundingClientRect=bounds;
 beforeLoad?.(viewer);
 const loading=viewer.load({model:'reference.glb',modelCamera:{position:[-.2,.25,1],target:[0,0,0],up:[0,1,0]}});
 if(!preparation?.defer)await loading;
 return {win,dispose,frame,viewer,loading,selected,representations,history,reference,frames,
  step(now:number){const callbacks=[...frames.values()];frames.clear();for(const fn of callbacks)fn(now);},visibility(value:boolean){hidden=value;win.document.dispatchEvent(new win.Event('visibilitychange'));},
  get scene(){return scene!;},get camera(){return camera!;},get controls(){return controls!;},get renders(){return renders;},get renderedCamera(){return renderedCamera;},
  resize(width:number,height:number){size={width,height};viewer.resize();},click(x:number,y:number){
   for(const type of ['pointerdown','pointerup']){
    const event=new win.MouseEvent(type,{clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:1});viewer.canvas.dispatchEvent(event);
   }
  },bounds};
}

export function deferredCompilation(){
 const pending:{resolve:()=>void;reject:(error:Error)=>void}[]=[];
 return {pending,defer:true,compileAsync:()=>new Promise<void>((resolve,reject)=>pending.push({resolve,reject}))};
}
export function projectedAxis(camera:THREE.Camera,a:THREE.Vector3,b:THREE.Vector3){return b.clone().project(camera).sub(a.clone().project(camera));}
export function projectedCorners(root:THREE.Object3D,camera:THREE.Camera){
 const box=new THREE.Box3().setFromObject(root),points:number[][]=[];
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(new THREE.Vector3(x,y,z).project(camera).toArray());
 return points;
}

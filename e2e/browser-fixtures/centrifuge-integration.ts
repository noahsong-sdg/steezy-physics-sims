import * as THREE from 'three';
import {setupFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge-ui.js';
import * as geometry from '../../src/studies/marathon/centrifuge/fuel-centrifuge-geometry.js';
import {DEFAULT_FUEL_CENTRIFUGE,simulateFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.ts';
import {simulateFuelTransport,sampleFuelTransport,fuelTransportCDF} from '../../src/studies/marathon/centrifuge/fuel-transport.ts';
import {comparisonDomain,computeFuelOperatingMap} from '../../src/studies/marathon/centrifuge/fuel-experiments.ts';
import {sampleFuelField} from '../../src/studies/marathon/centrifuge/fuel-field.js';
import {publicInputCoverage} from '../../src/studies/marathon/reference/public-sensitivity.ts';
import {fuelMotionState} from '../../src/studies/marathon/centrifuge/fuel-motion.js';
import {setupPreciseControls} from '../../src/platform/controls/precise-controls.js';
import {restoreScenario,type Scenario} from '../../src/studies/marathon/state/scenario-state.js';
import {DEFAULT_FUEL_THERMAL} from '../../src/studies/marathon/centrifuge/fuel-operation.js';

const identity={schemaVersion:1 as const,algorithm:'sha256' as const,sourceHash:'a'.repeat(64),sourceFiles:{'src/studies/marathon/centrifuge/fuel-centrifuge.ts':'b'.repeat(64)}};
const clone=<T>(value:T):T=>structuredClone(value);

export const flush=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
export const settle=async()=>{await new Promise(resolve=>setTimeout(resolve,160));await flush();};

/** Only browser display I/O is fake. Geometry, tracers, diagnostic adapters and worker calculations are real. */
export let current:any;
export function fixture(nativeRangePrecision=false,reducedMotion=true){
 document.body.innerHTML='<main></main>';const window=globalThis.window;
 if(nativeRangePrecision){
  const descriptor=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value')!;
  Object.defineProperty(window.HTMLInputElement.prototype,'value',{...descriptor,set(value){
   descriptor.set!.call(this,this.type==='range'&&Number.isFinite(Number(value))?Number(value).toPrecision(15):value);
  }});
 }
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:reducedMotion,addEventListener(){},removeEventListener(){}})});
 const requests:any[]=[],viewers:any[]=[],builds:any[]=[];let failNext=false;
 function release(scene:THREE.Group|undefined){
  if(!scene)return;const resources=new Set<any>();scene.traverse((object:any)=>{if(object.geometry)resources.add(object.geometry);for(const material of object.material?Array.isArray(object.material)?object.material:[object.material]:[]){resources.add(material);for(const value of Object.values(material) as any[])if(value?.isTexture)resources.add(value);}});for(const resource of resources)resource.dispose();
 }
 const graphics=[{createApparatusViewer:(frame:any,options:any)=>{
  const record:any={frame,options,asset:null,built:null,pose:{position:[0,0,0],target:[0,0,0],up:[0,1,0]},cameraSets:[],loads:[],animation:null,disposed:false,selection:null};
  record.api={async load(asset:any){
   record.animation=null;release(record.built?.scene);record.asset=asset;record.loads.push(asset);
   record.built=await options.loader.loadAsync(asset.model);
   // Model the viewer's post-load fit rather than pretending its uninitialized origin is a usable pose.
   const c=asset.model.config;record.pose={position:[c.lengthM*1.5,c.radiusM*6,c.lengthM],target:[0,0,0],up:[0,1,0]};
  },cameraPose:()=>clone(record.pose),setCamera:(pose:any)=>{if(pose){record.cameraSets.push(clone(pose));record.pose=clone(pose);}},
   setAnimation:(fn:any)=>{record.animation=fn;},refresh(){},resize(){},select:(id:any)=>{record.selection=id;},reset(){},
   dispose(){if(record.disposed)return;record.disposed=true;release(record.built?.scene);}};
  record.userCamera=(pose:any)=>{record.pose=clone(pose);options.onCamera?.(clone(pose));};viewers.push(record);return record.api;
 }},{...geometry,buildFuelCentrifugeGeometry:(value:any)=>{const built=geometry.buildFuelCentrifugeGeometry(value);builds.push({value,...built});return built;}}];
 const request=async(record:any,signal:any)=>{
  requests.push({record:clone(record),signal});
  if(failNext){failNext=false;throw new Error('Explicit worker failure');}
  if(record.kind==='fuel-operating-map')return {result:computeFuelOperatingMap(record.config,record.options),producingCode:identity};
  if(record.kind!=='fuel-centrifuge')throw new Error('Unexpected worker request');const result=simulateFuelCentrifuge(record.config);
  return {result:{...result,...(record.includeTransport?{transport:simulateFuelTransport(result,{cells:64,steps:128})}:{})},producingCode:identity};
 };
 const ui=setupFuelCentrifuge({document:window.document,request,loadGraphics:async()=>graphics as unknown as Awaited<ReturnType<NonNullable<NonNullable<Parameters<typeof setupFuelCentrifuge>[0]>['loadGraphics']>>>});
 const doc=window.document;
 const thermalEnable=doc.getElementById('fuel-thermal-enabled') as HTMLInputElement;thermalEnable.checked=false;
 (doc.getElementById('fuel-thermal-model') as HTMLSelectElement).value='lumped';
 (doc.getElementById('fuel-thermal-gasModel') as HTMLSelectElement).value='lumped';
 thermalEnable.dispatchEvent(new doc.defaultView!.Event('change'));
 const node=(id:string)=>{const n=window.document.getElementById(id);if(!n)throw new Error(id);return n as any;};
 const change=(id:string,value:string|number,type='input')=>{node(id).value=String(value);node(id).dispatchEvent(new window.Event(type,{bubbles:true}));};
 const check=(id:string,value:boolean)=>{node(id).checked=value;node(id).dispatchEvent(new window.Event('change',{bubbles:true}));};
 const start=async()=>{ui.setActive(true);await flush();if(!ui.latest||viewers.length!==1||!viewers[0].built.tools)throw new Error('Fixture initialization failed: '+ui.nodes.render.textContent);};

 return current={ui,window,requests,viewers,builds,node,change,check,start,failOnce(){failNext=true;}};
}

export {THREE,DEFAULT_FUEL_CENTRIFUGE,sampleFuelTransport,fuelTransportCDF,comparisonDomain,sampleFuelField,publicInputCoverage,fuelMotionState,setupPreciseControls,restoreScenario,DEFAULT_FUEL_THERMAL};

import {isFuelReferenceInput} from '../../src/studies/marathon/centrifuge/fuel-reference-update.js';
export {isFuelReferenceInput};
import {setupFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge-ui.js';
import {simulateFuelCentrifuge,type FuelConfig} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.js';
import {fuelMotionState,type FuelMotionMode} from '../../src/studies/marathon/centrifuge/fuel-motion.js';
import {simulateFuelTransport,sampleFuelTransport} from '../../src/studies/marathon/centrifuge/fuel-transport.js';
import {simulateFuelOperation} from '../../src/studies/marathon/centrifuge/fuel-operation.js';
import {restoreScenario} from '../../src/studies/marathon/state/scenario-state.js';
export {sampleFuelTransport,restoreScenario};
const identity={schemaVersion:1,algorithm:'sha256',sourceHash:'a'.repeat(64),sourceFiles:{'src/studies/marathon/centrifuge/fuel-centrifuge.ts':'b'.repeat(64)}};
export const reply=(record:any)=>{const result=simulateFuelCentrifuge(record.config);return {result:{...result,...(record.includeTransport?{transport:simulateFuelTransport(result)}:{})},producingCode:identity};};
export const settle=()=>new Promise(resolve=>setTimeout(resolve,160));
export const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};

export function create(options:any={}){
 document.body.innerHTML="<main></main>";

 let reduceListener:any;Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:!!options.reducedMotion,addEventListener:(_key:any,fn:any)=>{reduceListener=fn;},removeEventListener:()=>{reduceListener=null;}})});

 const requests:any[]=[],loaded:any[]=[],selected:any[]=[],built:any[]=[],motionCalls:any[]=[];let animation:any,viewerOptions:any,inspected=0,resets=0,disposed=0;
 const geometry={FUEL_COMPONENTS:[{id:'source',name:'Hollow cathode',purpose:'Drive discharge',material:'Tungsten jacket',basis:'Illustrative disclosed material'},
  {id:'coils',name:'Field coils',purpose:'Axial field',material:'Copper winding',basis:'Illustrative winding'},
  {id:'liner',name:'Hot lithium sub-vessel',purpose:'Control lithium surfaces',material:'Refractory tungsten liner',basis:'Illustrative lithium embodiment'},
  {id:'light-outlet',name:'Inner product outlet',purpose:'Extract inner stream',material:'Metal duct',basis:'Conditional enrichment topology'},
  {id:'heavy-outlet',name:'Outer outlet',purpose:'Extract outer stream',material:'Metal duct',basis:'Common outer outlet'},
  {id:'stages',name:'Cascade partitions',purpose:'Route interstage streams',material:'Metal dividers',basis:'Conditional cascade topology'}],
  buildFuelCentrifugeGeometry:(value:any)=>{built.push(value);return {scene:{name:'verified fixture geometry'},motion:options.motion?{clock:(mode:FuelMotionMode)=>fuelMotionState(value.result,0,mode),update:(time:number,mode:FuelMotionMode,scale?:number)=>{motionCalls.push({time,mode,scale,result:value.result});return {...fuelMotionState(value.result,time,mode),...(scale===undefined?{}:{secondsPerScreenSecond:scale})};}}:undefined};}};
 const graphics:any=[{createApparatusViewer:(_frame:any,config:any)=>{
  viewerOptions=config;return {load:async(asset:any)=>{animation=null;loaded.push(asset);await config.loader.loadAsync(asset.model);},setAnimation(fn:any){animation=fn;},refresh(){},select:(id:string)=>selected.push(id),reset:()=>resets++,dispose:()=>disposed++};
 }},geometry];
 const ui=setupFuelCentrifuge({document:window.document,
  request:(record:any,signal:any)=>{requests.push({record,signal});return options.request?options.request(record,signal):Promise.resolve(reply(record));},
  loadGraphics:options.loadGraphics??(async()=>graphics),onInspect:()=>inspected++});
 const node=(id:string)=>window.document.getElementById(id)! as any;
 const change=(id:string,value:string|number,type='input')=>{node(id).value=String(value);node(id).dispatchEvent(new window.Event(type,{bubbles:true}));};

 return {window,ui,node,change,requests,loaded,selected,built,motionCalls,get animation(){return animation;},reduce:()=>reduceListener?.({matches:true}),get viewerOptions(){return viewerOptions;},inspected:()=>inspected,resets:()=>resets,disposed:()=>disposed};
}

const operationIdentity={schemaVersion:1,algorithm:'sha256',sourceHash:'a'.repeat(64),sourceFiles:{'src/studies/marathon/centrifuge/fuel-operation.ts':'b'.repeat(64)}};
const operationFlush=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
export const operationSettle=async()=>{await new Promise(resolve=>setTimeout(resolve,160));await operationFlush();};
export function createOperation(hold=false,graphicsReady=Promise.resolve()){
 document.body.innerHTML="<main></main>";
 const dom={window},doc=document,requests:any[]=[],pending:any[]=[];let selected:any,animation:any,opened=0;const focused:string[]=[],focusedComponents:string[]=[];
 Object.defineProperty(dom.window,'matchMedia',{value:()=>({matches:true,addEventListener(){},removeEventListener(){}})});

 const solve=(r:any)=>{const rotor=simulateFuelCentrifuge(r.config);return {result:{...rotor,transport:simulateFuelOperation(rotor,r.operation,{},r.resume)},producingCode:operationIdentity};};
 const graphics:any=[{createApparatusViewer:(_frame:any,options:any)=>{selected=options;return {load:async(asset:any)=>options.loader.loadAsync(asset.model),select(){},focus(id:string){focusedComponents.push(id);},refresh(){},setAnimation(fn:any){animation=fn;},dispose(){}};}},
  {FUEL_COMPONENTS:[{id:'supply',name:'Discharge supply',purpose:'Inward radial current',material:'Metal and ceramic',basis:'Prescribed source'},...['coils','liner','light-outlet','pump','feed'].map(id=>({id,name:id,purpose:'Fixture component',material:'Illustrative',basis:'Not engineering CAD'}))],buildFuelCentrifugeGeometry:()=>({motion:{group:{visible:true},setSpecies(){},clock:()=>({secondsPerScreenSecond:.001,rotationSecondsPerScreenSecond:.001}),update:()=>({secondsPerScreenSecond:.001,speeds:{ion:0,neutral:0}})}})}];
 const ui=setupFuelCentrifuge({document:doc,loadGraphics:async()=>{await graphicsReady;return graphics;},onResults:()=>opened++,onControls:selector=>focused.push(selector),request:(r:any)=>{requests.push(structuredClone(r));return hold?new Promise<any>((resolve,reject)=>pending.push(()=>{try{resolve(solve(r));}catch(error){reject(error);}})):Promise.resolve(solve(r));}});
 const thermalEnable=doc.getElementById('fuel-thermal-enabled') as HTMLInputElement;thermalEnable.checked=false;
 (doc.getElementById('fuel-thermal-model') as HTMLSelectElement).value='lumped';
 (doc.getElementById('fuel-thermal-gasModel') as HTMLSelectElement).value='lumped';
 thermalEnable.dispatchEvent(new doc.defaultView!.Event('change'));
 const node=(id:string)=>doc.getElementById(id) as any;
 const change=(id:string,value:string|number,type='input')=>{node(id).value=String(value);node(id).dispatchEvent(new dom.window.Event(type,{bubbles:true}));};
 const start=async()=>{ui.setActive(true);if(hold)pending.shift()();await operationFlush();};

 return {ui,doc,node,change,start,requests,pending,focused,focusedComponents,get selected(){return selected;},get animation(){return animation;},get opened(){return opened;}};
}


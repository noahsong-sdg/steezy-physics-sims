import {setupFuelCentrifuge} from '../../src/studies/marathon/centrifuge/fuel-centrifuge-ui.js';
import {createFuelComparisonTools} from '../../src/studies/marathon/centrifuge/fuel-comparison-ui.js';
import {simulateFuelCentrifuge,DEFAULT_FUEL_CENTRIFUGE} from '../../src/studies/marathon/centrifuge/fuel-centrifuge.js';
import {simulateFuelOperation,DEFAULT_FUEL_THERMAL} from '../../src/studies/marathon/centrifuge/fuel-operation.js';
import {sampleFuelTransport,simulateFuelTransport} from '../../src/studies/marathon/centrifuge/fuel-transport.js';
import {captureScenario,restoreScenario,readScenario,scenarioLink} from '../../src/studies/marathon/state/scenario-state.js';
export {simulateFuelCentrifuge,simulateFuelOperation,DEFAULT_FUEL_CENTRIFUGE,DEFAULT_FUEL_THERMAL,sampleFuelTransport,simulateFuelTransport,captureScenario,restoreScenario,readScenario,scenarioLink};
export const accuracy={relativeTolerance:6.25e-7,temperatureToleranceK:1e-7};
export const spatialControls={'fuel-pair':'dt','fuel-thermal-enabled':true,'fuel-thermal-model':'spatial','fuel-thermal-gasModel':'spatial'};
export const scenario=(controls:Record<string,unknown>)=>({version:2,level:'2',controls});
export const flush=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
const identity={schemaVersion:1,algorithm:'sha256',sourceHash:'a'.repeat(64),sourceFiles:{'src/studies/marathon/centrifuge/fuel-operation.ts':'b'.repeat(64)}};

/** Actual DOM controls; the viewer is the existing injectable non-GPU boundary. */
export function createThermalFixture(kind='events'){
 const doc=document,requests:any[]=[],focused:string[]=[];let options:any,animation:any;
 doc.body.innerHTML='<main></main>';
 const graphics=[{createApparatusViewer:(_frame:any,value:any)=>{options=value;return {load:async(asset:any)=>value.loader.loadAsync(asset.model),select(){},focus(id:string){focused.push(id);},refresh(){},resize(){},setAnimation(fn:any){animation=fn;},dispose(){}};}},
  {FUEL_COMPONENTS:['supply','liner'].map(id=>({id,name:id,purpose:id,material:'Assumed',basis:'Concept model'})),buildFuelCentrifugeGeometry:()=>({motion:{group:{visible:true},setSpecies(){},clock:()=>({secondsPerScreenSecond:.001,rotationSecondsPerScreenSecond:.001}),update:()=>({secondsPerScreenSecond:.001,speeds:{ion:0,neutral:0}})}})}];
 const rotor=kind==='refined'?simulateFuelCentrifuge(DEFAULT_FUEL_CENTRIFUGE):undefined;
 const transport=rotor?simulateFuelOperation(rotor,{schemaVersion:1,events:[]},{cells:4,steps:4}):undefined;
 const ui=setupFuelCentrifuge({document:doc,loadGraphics:async()=>graphics as any,request:async(r:any)=>{
  requests.push(structuredClone(r));
  if(rotor&&transport){
   const timeControl=r.operation.thermal.gas?.accuracy?{method:'BE step doubling',...r.operation.thermal.gas.accuracy,startTimeS:r.resume?.timeS??0,acceptedPairs:7,rejectedSteps:3,maxErrorRatio:.5}:undefined;
   return {result:{...rotor,transport:{...transport,timeControl,operation:{...transport.operation,thermal:r.operation.thermal,events:r.operation.events}}}} as any;
  }
  const result=simulateFuelCentrifuge(r.config,r.operation?.events);
  return {result:{...result,transport:simulateFuelOperation(result,r.operation,kind==='spatial'?{cells:8,steps:32}:kind==='history'?{cells:8,steps:16}:{},r.resume)},producingCode:identity} as any;
 }});
 const node=(id:string)=>doc.getElementById(id) as any;
 const change=(id:string,value:string|number|boolean,type='input')=>{if(typeof value==='boolean')node(id).checked=value;else node(id).value=String(value);node(id).dispatchEvent(new Event(type,{bubbles:true}));};
 const thermal=(enabled:boolean)=>change('fuel-thermal-enabled',enabled,'change');
 if(kind!=='refined'){
  node('fuel-thermal-enabled').checked=false;node('fuel-thermal-model').value='lumped';node('fuel-thermal-gasModel').value='lumped';node('fuel-thermal-enabled').dispatchEvent(new Event('change'));
 }
 return {ui,doc,node,change,thermal,requests,focused,get options(){return options;},get animation(){return animation;},async start(){ui.setActive(true);await flush();},async spatial(){thermal(true);change('fuel-thermal-model','spatial','change');await ui.run();}};
}

export const snapshot=(currentA=.03)=>({result:simulateFuelCentrifuge({...DEFAULT_FUEL_CENTRIFUGE,currentA}),producingCode:null});
export function createComparisonFixture(){
 document.body.innerHTML='<main></main>';const requests:any[]=[],applied:any[]=[],pins:any[]=[];
 const tools=createFuelComparisonTools({document,host:document.querySelector('main')!,request:(record:any,signal:any)=>new Promise<any>(resolve=>requests.push({record,signal,resolve})),onApply:(value:any)=>applied.push(value),onPin:(value:any)=>pins.push(value)});
 return {tools,doc:document,requests,applied,pins,buttons:()=>[...document.querySelectorAll('button')]};
}

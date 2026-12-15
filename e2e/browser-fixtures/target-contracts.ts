import {setupCoupledTarget,type CoupledTargetRequest,type CoupledTargetResult} from '../../src/studies/marathon/beam/coupled-target-ui.js';
import {DEFAULT_FUSION_BEAM,simulateFusionBeam} from '../../src/studies/marathon/beam/fusion-reactor.js';
import {simulateCoupledTarget} from '../../src/studies/marathon/beam/coupled-target.js';

let ui:ReturnType<typeof setupCoupledTarget>,source:ReturnType<typeof simulateFusionBeam>,originalSource:string;
let pending:{record:CoupledTargetRequest;signal:AbortSignal;resolve:(value:CoupledTargetResult)=>void;reject:(error:Error)=>void}[]=[],updates:any[]=[],statuses:any[]=[],plots:any[]=[],transformed:any[]=[],materialActions=0,acceptedEvents=0;
let initialResult:CoupledTargetResult|null=null,reference:any;
const identity=(letter:string)=>({schemaVersion:1,algorithm:'sha256',sourceHash:letter.repeat(64),sourceFiles:{'src/studies/marathon/worker/worker.ts':'f'.repeat(64)}});
export function mount({deferred=false,failFirst=false,recorded=''}={}){
 document.body.innerHTML='<main aria-label="Target fixture"></main>';pending=[];updates=[];statuses=[];plots=[];transformed=[];materialActions=0;acceptedEvents=0;initialResult=null;
 reference=recorded?{schemaVersion:1,geometry:'HOMOGENEOUS_HALFSPACE',experimentallyValidatedLiT:false,finiteFilmRetentionLaw:false,assumptions:{electronicStoppingMode:'INTERPOLATED'},upstreamExample:{roundedReferenceMatch:false},depthEdgesM:[0,1e-6,2e-6],
 ...(recorded==='extended'?{displayDepthEdgesM:[0,1e-6,2e-6,3e-6,4e-6]}:{}),cases:recorded==='extended'?[{energyKeV:500,seed:3501,incidentCount:2048,perIncidentDepthFractions:[0,0],beyondHistogramFraction:1,reflectedFraction:0,unclassifiedFraction:0,displayPerIncidentDepthFractions:[0,0,.6,.3],beyondDisplayHistogramFraction:.1}]:[{energyKeV:20,seed:3501,incidentCount:2048,perIncidentDepthFractions:[.1,.2],beyondHistogramFraction:.6,reflectedFraction:.1,unclassifiedFraction:0},{energyKeV:100,seed:3502,incidentCount:2048,perIncidentDepthFractions:[.2,.2],beyondHistogramFraction:.5,reflectedFraction:.1,unclassifiedFraction:0}]}:undefined;
 const host=document.querySelector('main')!;
 ui=setupCoupledTarget(host,{implantationReference:reference,onUpdate:value=>updates.push(value),onStatus:value=>statuses.push(value),onPlot:value=>plots.push(value),transformPlots:(curves,context)=>{transformed.push(context);return curves;},onMaterialMode:()=>materialActions++,request:(record,signal)=>new Promise((resolve,reject)=>{
  pending.push({record,signal,resolve,reject});if(!deferred){if(failFirst&&pending.length===1)reject(new Error('Target worker failed.'));else resolve(simulateCoupledTarget(record.beam,record.config));}
 })});
 document.body.append(ui.settings,ui.snapshot,ui.references);for(const details of document.querySelectorAll('details'))details.open=true;
 const referenceControl=document.createElement('button');referenceControl.textContent='Reference control';ui.referenceHost.append(referenceControl);
 document.getElementById('coupled-time')!.addEventListener('coupled-accepted',()=>acceptedEvents++);
 for(const [id,value]of [['coupled-cooldownS','0'],['coupled-depthCells','4']]){const node=document.getElementById(id!) as HTMLInputElement;node.value=value!;node.dispatchEvent(new Event(id==='coupled-depthCells'?'change':'input',{bubbles:true}));}
 source=simulateFusionBeam({...DEFAULT_FUSION_BEAM,stoppingModel:'geant4-bragg',materialColumnM2:1e21,targetColumnM2:7e20,exposureS:.1});originalSource=JSON.stringify(source);
}
export function update(current=.01,material=true){source=simulateFusionBeam({...source.config,beamCurrentA:current,stoppingModel:material?'geant4-bragg':'linear'});originalSource=JSON.stringify(source);ui.update(source);}
export function invalidate(){ui.update(null);}
export function invalidSetting(){const node=document.getElementById('coupled-diffusivityM2S') as HTMLInputElement;node.type='number';node.value='';node.dispatchEvent(new Event('input',{bubbles:true}));}
export function complete(index:number,letter?:string,legacy=false){const item=pending[index]!;const result=simulateCoupledTarget(item.record.beam,item.record.config);item.resolve({...result,...(letter?{producingCode:legacy?{schemaVersion:1,sourceHash:'old'} as any:identity(letter)}:{})});}
export function reject(index:number){pending[index]!.reject(new Error('Obsolete worker error'));}
export function remember(){initialResult=ui.result;}
export function state(){
 const result=ui.result,selected=updates.at(-1)?.state,lastStatus=statuses.at(-1);
 return {phase:ui.status.phase,result:result?{config:result.config,assumptions:result.assumptions,final:result.final,history:result.history,producingCode:result.producingCode}:null,
  requests:pending.map(value=>({beam:value.record.beam,config:value.record.config,aborted:value.signal.aborted})),materialActions,acceptedEvents,updates:updates.length,
  latestUpdate:selected?{state:selected,source:updates.at(-1).source,sameResult:updates.at(-1).result===result}:null,
  lastStatus:lastStatus?{phase:lastStatus.phase,snapshot:lastStatus.snapshot?{source:lastStatus.snapshot.source,state:lastStatus.snapshot.state}:null}:null,
  sameResult:result===initialResult,sourceUnchanged:JSON.stringify(source)===originalSource,
  referenceAttached:ui.referenceHost.querySelector('button')?.textContent==='Reference control',reference,
  plotRecords:plots.map(value=>({observable:value.observable,curves:value.curves.map((curve:any)=>({y:curve.y,x:curve.x}))})),samePlotHost:plots.at(-1)?.host===transformed.at(-1)?.host};
}
export function dispose(){ui.update(null);}
export function recoverSetting(){const node=document.getElementById('coupled-diffusivityM2S') as HTMLInputElement;node.type='range';node.value='-12';node.dispatchEvent(new Event('input',{bubbles:true}));}
export function active(value:boolean){ui.setActive(value);}

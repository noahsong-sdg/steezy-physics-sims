import {setupMarathonModels} from '../../src/studies/marathon/beam/marathon-ui.js';
import {setupFusionLaboratory} from '../../src/studies/marathon/beam/fusion-ui.js';
import {simulateCoupledTarget} from '../../src/studies/marathon/beam/coupled-target.js';
import {surfaceState} from '../../src/studies/marathon/view/surface-state.js';
import {setupPreciseControls} from '../../src/platform/controls/precise-controls.js';
let models:ReturnType<typeof setupMarathonModels>|undefined,sourceOnly:ReturnType<typeof setupFusionLaboratory>|undefined;
let sources:any[]=[],states:any[]=[],requests:any[]=[],displayed:any=null,pending=false,fail=false,frames=new Map<number,FrameRequestCallback>(),serial=0;
export function mount({inactive=false,deferred=false,source=false,coalesced=false}={}){
 const template=document.getElementById('beam-template') as HTMLTemplateElement;document.getElementById('beam-host')!.replaceChildren(template.content.cloneNode(true));
 sources=[];states=[];requests=[];displayed=null;pending=false;fail=false;frames=new Map();serial=0;models=undefined;sourceOnly=undefined;
 for(const node of document.querySelectorAll<HTMLElement>('[hidden]'))node.hidden=false;
 for(const node of document.querySelectorAll<HTMLDetailsElement>('details'))node.open=true;
 if(coalesced){window.requestAnimationFrame=fn=>{frames.set(++serial,fn);return serial;};window.cancelAnimationFrame=id=>{frames.delete(id);};}
 if(source){sourceOnly=setupFusionLaboratory({active:!inactive,coalesceInputs:coalesced,onUpdate:value=>sources.push(value)});return;}
 models=setupMarathonModels({active:!inactive,onSource:value=>sources.push(value),onState:value=>{states.push(value);displayed=value?surfaceState({model:'beam-target',settings:value.result.config,result:value.result,acceptedModel:'beam-target',acceptedSettings:value.result.config,selectedState:value.state,source:value.source,acceptedSource:value.source}):null;},onStatus:value=>{pending=value.phase==='pending';},requestTarget:(record,signal)=>new Promise((resolve,reject)=>{
  requests.push({record,signal,resolve,reject});if(!deferred){if(fail)reject(new Error('Rejected material state'));else resolve(simulateCoupledTarget(record.beam,record.config));}
 })});
 document.body.append(models.target.settings,models.target.snapshot);for(const node of document.querySelectorAll('details'))node.open=true;
 const neutronPanel=document.querySelector<HTMLDetailsElement>('.neutron-transport-panel')!;neutronPanel.open=true;neutronPanel.dispatchEvent(new Event('toggle'));
 for(const [id,value]of [['fusion-exposureS','1'],['coupled-cooldownS','1'],['coupled-depthCells','4']]){const node=document.getElementById(id!) as HTMLInputElement;node.value=value!;node.dispatchEvent(new Event(id==='coupled-depthCells'?'change':'input',{bubbles:true}));}
 setupPreciseControls(document);
}
export function state(){return {sources:sources.map(value=>value?.config??null),states:states.map(value=>value?{state:value.state,source:value.source}:null),requests:requests.map(value=>({source:value.record.beam,config:value.record.config,aborted:value.signal.aborted})),displayed,pending,phase:models?.target.status.phase,target:models?.target.result,neutrons:models?.neutrons.read(),source:models?.source.read()??sourceOnly?.read(),frameCount:frames.size,exposureCount:document.querySelectorAll('#fusion-exposureS').length,exposureOwned:models?.target.durationHost.contains(document.getElementById('fusion-exposureS'))};}
export function active(value:boolean){if(models)models.setActive(value);else sourceOnly?.setActive(value);}
export function failure(value:boolean){fail=value;}
export function complete(index:number){const item=requests[index];item.resolve(simulateCoupledTarget(item.record.beam,item.record.config));}
export function flush(){const callbacks=[...frames.values()];frames.clear();for(const fn of callbacks)fn(0);}
export function sourceUpdate(){sourceOnly?.update();}
export function dispose(){models?.setActive(false);models?.target.update(null);}

export function invalidTarget(){const node=document.getElementById("coupled-diffusivityM2S") as HTMLInputElement;node.type="number";node.value="";node.dispatchEvent(new Event("input",{bubbles:true}));}

import {setupApparatus,type SetupApparatusOptions} from '../../src/studies/marathon/view/apparatus-ui.js';
import {fusionComponents} from '../../src/studies/marathon/view/component-catalog.js';
function deferred(){let resolve!:(value:any)=>void;const promise=new Promise<any>(done=>{resolve=done;});return {promise,resolve};}
async function settle(){for(let i=0;i<6;i++)await Promise.resolve();}
function wrapper(viewerModuleLoader:NonNullable<SetupApparatusOptions['viewerModuleLoader']>){
 const host=document.createElement('main');document.body.append(host);const previous=globalThis.IntersectionObserver;let observe!:(value:{isIntersecting:boolean}[])=>void,disconnected=0;
 globalThis.IntersectionObserver=class{constructor(callback:any){observe=callback;}observe(){}unobserve(){}takeRecords(){return [];}readonly root=null;readonly rootMargin='0px';readonly scrollMargin='0px';readonly thresholds=[0];disconnect(){disconnected++;}};
 const ui=setupApparatus(host,{viewerModuleLoader,components:fusionComponents});
 const choices=host.querySelector<HTMLSelectElement>('select[aria-label="Select a component"]')!,retry=[...host.querySelectorAll('button')].find(button=>button.textContent==='Retry 3D')!;
 return {ui,host,choices,retry,visible:(isIntersecting:boolean)=>observe([{isIntersecting}]),get disconnected(){return disconnected;},close(){ui.dispose();host.remove();globalThis.IntersectionObserver=previous;}};
}
export async function deferredVisibility(){
 const module=deferred();let created=0;const loads:string[]=[],w=wrapper(()=>module.promise);
 try{w.ui.show('beam-target');w.visible(true);w.visible(false);module.resolve({createApparatusViewer:()=>{created++;return {load:async(asset:any)=>{loads.push(asset.model);return true;},select(){},reset(){},dispose(){}};}});
  await settle();const hiddenCreated=created;w.visible(true);await settle();return {hiddenCreated,created,loads};
 }finally{w.close();}
}
export async function initialModeOwnership(){
 const module=deferred(),initial=deferred(),loads:string[]=[],w=wrapper(()=>module.promise);
 try{w.ui.show('beam-target');w.visible(true);w.ui.show('beam-target');module.resolve({createApparatusViewer:()=>({load:(asset:any)=>{loads.push(asset.model);return loads.length===1?initial.promise:Promise.resolve(true);},select(){},reset(){},dispose(){}})});
  await settle();const initialLoads=[...loads];w.ui.show('beam-target');initial.resolve(true);await settle();return {initialLoads,loads};
 }finally{w.close();}
}
export async function retryAndComponent(){
 let attempts=0;const selected:string[]=[],w=wrapper(async()=>({createApparatusViewer:(_frame,options)=>({load:async()=>{attempts++;if(attempts===1){options.onError?.(new Error('network'));return false;}return true;},select:(id:string)=>selected.push(id),reset(){},dispose(){}})}));
 try{w.ui.show('beam-target');w.visible(true);await settle();const failedRetryHidden=w.retry.hidden;w.retry.click();await settle();const retried={attempts,hidden:w.retry.hidden};w.choices.value='target';w.choices.dispatchEvent(new Event('change'));return {failedRetryHidden,retried,selected};
 }finally{w.close();}
}
export async function componentLoadOwnership(){
 const first=deferred(),second=deferred();let loads=0;const w=wrapper(async()=>({createApparatusViewer:()=>({load:()=>++loads===1?first.promise:loads===2?second.promise:Promise.resolve(false),select(){},reset(){},dispose(){}})}));
 try{w.ui.show('beam-target');const initialDisabled=w.choices.disabled;w.visible(true);await settle();w.ui.show('beam-target');first.resolve(true);await settle();const superseded={loads,disabled:w.choices.disabled};second.resolve(true);await settle();const acceptedDisabled=w.choices.disabled;w.visible(false);w.visible(true);await settle();const resumedDisabled=w.choices.disabled;w.ui.show('beam-target');await settle();return {initialDisabled,superseded,acceptedDisabled,resumedDisabled,failedDisabled:w.choices.disabled};
 }finally{w.close();}
}
export async function cancelledConstruction(){
 const module=deferred();let created=0;const w=wrapper(()=>module.promise);
 try{w.ui.show('beam-target');w.visible(true);w.ui.dispose();module.resolve({createApparatusViewer:()=>{created++;}});await settle();return {created,children:w.host.children.length,disconnected:w.disconnected};
 }finally{w.close();}
}

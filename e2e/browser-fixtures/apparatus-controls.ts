import {setupApparatus} from '../../src/studies/marathon/view/apparatus-ui.js';
import {fusionComponents} from '../../src/studies/marathon/view/component-catalog.js';

const flush=async(count=6)=>{for(let i=0;i<count;i++)await Promise.resolve();};
function fixture(){
 const frame=document.createElement('iframe');document.body.append(frame);
 const win=frame.contentWindow! as Window & typeof globalThis,host=win.document.createElement('main');win.document.body.append(host);
 const original=globalThis.IntersectionObserver;
 let callback:IntersectionObserverCallback,observer:IntersectionObserver,target:Element;
 globalThis.IntersectionObserver=class implements IntersectionObserver{
  readonly root=null;readonly rootMargin='0px';readonly scrollMargin='0px';readonly thresholds=[0];
  constructor(value:IntersectionObserverCallback){callback=value;observer=this;}
  observe(value:Element){target=value;}
  unobserve(){}disconnect(){}takeRecords(){return [];}
 };
 return {win,host,reveal(value:boolean){callback([{isIntersecting:value,target} as IntersectionObserverEntry],observer);},close(){globalThis.IntersectionObserver=original;frame.remove();}};
}
export async function componentDropdown(){
 const f=fixture(),selected:string[]=[];
 const ui=setupApparatus(f.host,{components:fusionComponents,onSelect:id=>selected.push(id),viewerModuleLoader:async()=>({createApparatusViewer:()=>({async load(){return true;},select(){},reset(){},dispose(){}})})});
 try{
  ui.show('beam-target');f.reveal(true);await flush();
  const choice=f.host.querySelector<HTMLSelectElement>('select[aria-label="Select a component"]')!;
  const enabled=!choice.disabled;choice.value='target';choice.dispatchEvent(new f.win.Event('change'));
  return {enabled,selected,value:choice.value};
 }finally{ui.dispose();f.close();}
}
export async function observerResume(){
 const f=fixture();let loads=0,paused=false,beamVisible=true;const active:boolean[]=[];
 const ui=setupApparatus(f.host,{viewerModuleLoader:async()=>({createApparatusViewer:()=>({
  async load(){loads++;paused=false;beamVisible=true;return true;},select(){},reset(){},dispose(){},setActive(value){active.push(value);},
 })})});
 try{
  ui.show('beam-target');f.reveal(true);await flush();const initialLoads=loads;
  paused=true;beamVisible=false;f.reveal(false);f.reveal(true);await flush();
  return {initialLoads,loads,paused,beamVisible,active:active.at(-1)};
 }finally{ui.dispose();f.close();}
}
export async function failedLoadRetry(){
 const f=fixture();let finish!:(success:boolean)=>void,loads=0;
 const ui=setupApparatus(f.host,{viewerModuleLoader:async()=>({createApparatusViewer:(_,options)=>({
  load(){loads++;return new Promise<boolean>(resolve=>{finish=success=>{if(!success)options.onError?.(new Error('Load rejected'));resolve(success);};});},select(){},reset(){},dispose(){},
 })})});
 try{
  ui.show('beam-target');f.reveal(true);await flush(3);f.reveal(false);f.reveal(true);const pendingLoads=loads;
  finish(false);await flush();const retry=[...f.host.querySelectorAll('button')].find(button=>button.textContent==='Retry 3D')!,retryVisible=!retry.hidden;
  retry.click();const retryLoads=loads;finish(true);await flush();f.reveal(false);f.reveal(true);await flush(3);
  return {pendingLoads,retryVisible,retryLoads,finalLoads:loads};
 }finally{ui.dispose();f.close();}
}

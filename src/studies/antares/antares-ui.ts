import {revealAntaresTarget} from './antares-inspector.js';
import {mountSystemMap} from './antares-system-map.js';
import './antares-system-map.css';
import './antares-material-path.css';
import './antares-transport-comparison.css';
import './antares-engineering.css';
import {mountThermalLesson} from './antares-thermal-ui.js';
import './antares.css';
import {ANTARES_LABELS,TRISO_LAYERS,flowFrame,type TrisoLayerId} from './antares-learning.js';
import {ANTARES_COMPONENTS,antaresLesson,REACTOR_HEAT_PATH,type AntaresComponentId} from './antares-lessons.js';
import {createAntaresScene,type AntaresView} from './antares-scene.js';
import {readSicTransportAtoms,readSicVacancyTransportAtoms,type SicTransportAtoms} from './antares-atoms.js';
import {mountAntaresWorkspace} from './antares-workspace.js';
import {readSicTransport,readSicVacancyTransport,type SicTransport,type SicVacancyTransport} from './antares-transport.js';
import {mountTransportLesson} from './antares-transport-ui.js';
const element=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
let selected:AntaresComponentId='core',view:AntaresView='assembly';
const page=location.pathname.includes('materials')?'materials':'reactor';
let scene:ReturnType<typeof createAntaresScene>|undefined;
let playing=false,flowEnabled=false,progress=0,lastTime:number|undefined;
let pilot:SicTransportAtoms|undefined,atomicPlaying=false,atomicIndex=0,lastAtomicTime=0,atomicTimer:number|null=null;
const atomicRecords={vacancy:'/data/antares-sic-transport-l12-carbon-vacancy-1920ps-atoms.json',transport:'/data/antares-sic-transport-l12-480ps-atoms.json'} as const;
type AtomicRecord=keyof typeof atomicRecords;
let atomicRevision=0,atomicLoad=Promise.resolve(),atomicAbort:AbortController|null=null;
const systemMap=page==='reactor'?mountSystemMap(element('system-map-host'),inspect,id=>{
 inspect(id);revealAntaresTarget(element('component-lesson'));
}):null;
function format(x:number){return x.toLocaleString('en-US',{maximumSignificantDigits:4});}
function select(id:AntaresComponentId){
 systemMap?.update(id);selected=id;const lesson=antaresLesson(id);scene?.select(id);
 if(!document.getElementById('lesson-title'))return;
 element('lesson-title').textContent=lesson.name;
 element('purpose').textContent=REACTOR_HEAT_PATH[id];
 element('material').textContent=lesson.material;
 element('lesson-equation').textContent=id==='core'?'Conduction: ΔT = q″L/κ. For the same heat flux and thickness, halving conductivity doubles the temperature drop.':id==='cycle'?'Heat balance: Q̇in = P + Q̇rejected. Every watt not converted to work must leave through cooling.':'';
 element<HTMLSelectElement>('reactor-component').value=id;
}
function updateView(){
 const canvas=element('antares-scene');
 canvas.setAttribute('aria-label',`${view==='atoms'?'Recorded SiC atoms':view==='particle'?'Generic TRISO fuel particle':'Illustrative 3D reactor'}. Drag to orbit. Use arrow keys to turn and plus or minus to zoom.`);
 canvas.setAttribute('aria-describedby',view==='atoms'?'scale-note atomic-context atomic-dimensions':'scale-note');
 if(page==='materials')element('atomic-panel').hidden=view!=='atoms';
 element('view-component-lesson').hidden=view!=='assembly';
 element('view-layer-reading').hidden=view!=='particle';
 element('view-material-return').hidden=view!=='atoms';
 if(view!=='assembly'){playing=false;flowEnabled=false;updateFlow();}
 if(page==='materials'&&view!=='atoms'){atomicPlaying=false;updateAtomicPlayback();}
 if(page==='reactor')for(const id of ['flow-play','flow-reset','flow-position'])element<HTMLInputElement>(id).disabled=view!=='assembly';
 scene?.view(view,element<HTMLInputElement>('exploded').checked,element<HTMLInputElement>('cutaway').checked);
 for(const id of ['exploded','cutaway'])element<HTMLInputElement>(id).disabled=view!=='assembly';
 element('scale-note').textContent=view==='atoms'?'Recorded SiC positions in angstrom. Sphere radii identify species; they are not measured atom sizes.':view==='particle'?'Generic TRISO cutaway. Layer thicknesses are enlarged for inspection; no measured size is assigned.':'Select a component to explore its role in the heat path.';
}
if(page==='materials')element('view-selected-layer').addEventListener('click',()=>{
 const layer=document.querySelector<HTMLButtonElement>('[data-layer][aria-pressed="true"]')!.dataset.layer as TrisoLayerId;
 selectLayer(layer);element('antares-scene').focus({preventScroll:true});element('antares-scene').scrollIntoView({block:'center'});
});
if(page==='materials')element('open-atoms').addEventListener('click',()=>{view='atoms';updateView();element('antares-scene').scrollIntoView({block:'start'});});
for(const id of ['cutaway','exploded'])element(id).addEventListener('change',updateView);
element('home').addEventListener('click',()=>scene?.home());
function inspect(id:AntaresComponentId){
 playing=false;flowEnabled=false;view='assembly';updateView();select(id);updateFlow();
}
function selectLayer(id:TrisoLayerId){
 if(page!=='materials')return;
 const layer=TRISO_LAYERS.find(item=>item.id===id)!;
 view='particle';select('core');updateView();scene?.selectLayer(id);
 element('layer-title').textContent=layer.name;element('layer-purpose').textContent=layer.purpose;
 for(const button of document.querySelectorAll<HTMLButtonElement>('[data-layer]'))button.setAttribute('aria-pressed',String(button.dataset.layer===id));
}
if(page==='materials')element('triso-layers').innerHTML=TRISO_LAYERS.map(layer=>`<button data-layer="${layer.id}" aria-pressed="false"><i style="background:${layer.color}"></i>${layer.name}</button>`).join('');
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-layer]'))button.addEventListener('click',()=>selectLayer(button.dataset.layer as TrisoLayerId));
if(page==='reactor')element('component-labels').innerHTML='<svg id="label-leaders" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"></svg>'+ANTARES_COMPONENTS.map(item=>`<button data-label="${item.id}" tabindex="-1" aria-hidden="true">${item.name}</button>`).join('');
const labelButtons=[...document.querySelectorAll<HTMLButtonElement>('[data-label]')];
const labelLeaders=document.getElementById('label-leaders');
const sceneCanvas=element<HTMLCanvasElement>('antares-scene');
for(const button of labelButtons)button.addEventListener('click',()=>inspect(button.dataset.label as AntaresComponentId));
function updateFlow(){
 if(page==='materials'){scene?.setAnimating(false);scene?.showFlow(0,false);return;}
 const frame=flowFrame(progress);
 if(flowEnabled&&view==='assembly'&&selected!==frame.id)select(frame.id);
 element('flow-title').textContent=frame.name;element('flow-reading').textContent=frame.reading;
 element('flow-status').textContent=playing?'Playing explanatory sequence':progress===1?'Explanation complete':'Paused';
 element('flow-play').textContent=playing?'Pause explanation':'Play explanation';element('flow-play').setAttribute('aria-pressed',String(playing));
 element<HTMLInputElement>('flow-position').value=String(progress);
 scene?.setAnimating(playing);scene?.showFlow(progress,flowEnabled&&view==='assembly');
}
if(page==='reactor')element('flow-play').addEventListener('click',()=>{if(progress===1)progress=0;playing=!playing;flowEnabled=true;lastTime=undefined;updateFlow();});
if(page==='reactor')element('flow-reset').addEventListener('click',()=>{progress=0;playing=false;flowEnabled=true;updateFlow();});
if(page==='reactor')element('flow-position').addEventListener('input',()=>{progress=Number(element<HTMLInputElement>('flow-position').value);playing=false;flowEnabled=true;updateFlow();});
try{scene=createAntaresScene(sceneCanvas,inspect,selectLayer);element('graphics-status').textContent='Drag to orbit · select a component';}
catch{element('graphics-status').textContent='3D is unavailable. Lessons and calculations remain available.';}
if(page==='reactor')element('reactor-component').innerHTML=ANTARES_COMPONENTS.map(item=>`<option value="${item.id}">${item.name}</option>`).join('');
if(page==='reactor')element('reactor-component').addEventListener('change',()=>inspect(element<HTMLSelectElement>('reactor-component').value as AntaresComponentId));
select('core');updateView();
if(page==='materials'){element('layer-title').textContent=TRISO_LAYERS[3].name;element('layer-purpose').textContent=TRISO_LAYERS[3].purpose;}
if(page==='materials')scene?.selectLayer('sic');document.querySelector('[data-layer="sic"]')?.setAttribute('aria-pressed','true');updateFlow();
function stopAtomicTimer(){if(atomicTimer!==null){window.clearInterval(atomicTimer);atomicTimer=null;}}
function syncAtomicTimer(){
 if(!atomicPlaying||!pilot||document.hidden){stopAtomicTimer();return;}
 if(atomicTimer!==null)return;
 lastAtomicTime=performance.now();
 atomicTimer=window.setInterval(()=>{
  if(!atomicPlaying||!pilot||document.hidden){stopAtomicTimer();return;}
  const time=performance.now(),steps=Math.floor((time-lastAtomicTime)/120);
  if(steps<1)return;
  lastAtomicTime+=steps*120;showAtomicFrame(Math.min(atomicIndex+steps,pilot.frames.length-1));
  if(atomicIndex===pilot.frames.length-1){atomicPlaying=false;updateAtomicPlayback();}
 },120);
}
function updateAtomicPlayback(){
 element('atomic-play').textContent=atomicPlaying?'Pause snapshots':'Play snapshots';
 element('atomic-play').setAttribute('aria-pressed',String(atomicPlaying));
 syncAtomicTimer();
}
function showAtomicFrame(index:number){
 if(!pilot)return;
 atomicIndex=index;scene?.atomicFrame(index);
 element<HTMLInputElement>('atomic-position').value=String(index);
 const t=pilot.frames[index].timePs,end=pilot.frames.at(-1)!.timePs;
 element('atomic-time').textContent=`${format(t)} ps / ${format(end)} ps · snapshot ${index+1} of ${pilot.frames.length}`;
 document.getElementById('atomic-cursor')?.setAttribute('d',`M${55+t/end*440} 20V155`);
}
if(page==='materials')element('atomic-position').addEventListener('input',()=>{
 atomicPlaying=false;updateAtomicPlayback();if(view!=='atoms'){view='atoms';updateView();}
 showAtomicFrame(Number(element<HTMLInputElement>('atomic-position').value));
});
if(page==='materials')element('atomic-play').addEventListener('click',()=>{
 if(!pilot)return;
 view='atoms';updateView();if(atomicIndex===pilot.frames.length-1)showAtomicFrame(0);
 atomicPlaying=!atomicPlaying;lastAtomicTime=performance.now();updateAtomicPlayback();
});
async function loadPilot(record:AtomicRecord,preloadedTransport?:SicTransport|null){
 const revision=++atomicRevision;
 atomicAbort?.abort();
 const controller=new AbortController();atomicAbort=controller;
 pilot=undefined;
 element<HTMLButtonElement>('open-atoms').disabled=true;
 if(view==='atoms'){view='particle';updateView();}
 atomicPlaying=false;updateAtomicPlayback();
 for(const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))button.disabled=true;
 for(const id of ['atomic-play','atomic-position'])element<HTMLInputElement>(id).disabled=true;
 element('atomic-status').textContent='Loading the selected numerical record…';
 try{
  const canonicalUrl=record==='vacancy'?'/data/antares-sic-transport-l12-carbon-vacancy-1920ps.json':'/data/antares-sic-transport-l12-480ps.json';
  let raw:unknown;
  let canonicalTransport:SicTransport;
  if(preloadedTransport){
   const response=await fetch(atomicRecords[record],{signal:controller.signal});
   if(!response.ok)throw new Error('Snapshot download failed.');
   raw=await response.json();
   canonicalTransport=preloadedTransport;
  }else{
   const [atomsResponse,transportResponse]=await Promise.all([
    fetch(atomicRecords[record],{signal:controller.signal}),
    fetch(canonicalUrl,{signal:controller.signal}),
   ]);
   if(!atomsResponse.ok)throw new Error('Snapshot download failed.');
   if(!transportResponse.ok)throw new Error('Transport record download failed.');
   const [rawAtoms,rawTransport]=await Promise.all([atomsResponse.json() as Promise<unknown>,transportResponse.json() as Promise<unknown>]);
   raw=rawAtoms;
   canonicalTransport=record==='vacancy'?readSicVacancyTransport(rawTransport):readSicTransport(rawTransport);
  }
  if(revision!==atomicRevision)return;
  const loaded=record==='vacancy'?readSicVacancyTransportAtoms(raw,canonicalTransport as SicVacancyTransport):readSicTransportAtoms(raw,canonicalTransport);
  if(revision!==atomicRevision)return;
  scene?.setAtomicData(loaded);pilot=loaded;
  const lengths=pilot.boundsA.map(([low,high])=>high-low),volume=lengths.reduce((a,b)=>a*b,1);
  const dimensions=document.getElementById('atomic-dimensions')??document.createElement('p');
  dimensions.id='atomic-dimensions';dimensions.className='note';
  dimensions.textContent=`Recorded cell lengths (x, y, z): ${lengths.map(format).join(' × ')} Å. Volume: ${format(volume)} Å³. Each record is fitted to the view.`;
  element('atomic-context').after(dimensions);
  const failed=Object.values(pilot.checks).filter(passed=>!passed).length;
  element('atomic-status').textContent=`${pilot.parameters.atoms} atoms · ${pilot.parameters.timestep_fs} fs time step · ${format(pilot.frames.at(-1)!.timePs)} ps · ${failed} failed local screens`;
  element<HTMLInputElement>('atomic-position').max=String(pilot.frames.length-1);
  element<HTMLAnchorElement>('atomic-download').href=atomicRecords[record];
  element('atomic-notice').textContent=`Snapshots every ${format(pilot.frames[1].timePs-pilot.frames[0].timePs)} ps · recorded positions · illustrative playback speed.`;
  element('atomic-context').textContent=record==='vacancy'?'Complete 1920 ps carbon-vacancy record, seed 829173. This cell contains 432 silicon atoms and 431 carbon atoms. One carbon atom was removed from 864 original sites. No marker tracks the vacancy position. Gold identifies silicon; blue identifies carbon.':record==='transport'?'Complete 480 ps reference, seed 829173. These atoms match the selected 480 ps perfect-crystal record. Gold identifies silicon; blue identifies carbon.':'Gold identifies silicon; blue identifies carbon.';
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))button.setAttribute('aria-pressed',String(button.dataset.atomicRecord===record));
  for(const id of ['open-atoms','atomic-play','atomic-position'])element<HTMLInputElement>(id).disabled=!scene;
  const end=pilot.frames.at(-1)!.timePs,temperatures=pilot.temperature.map(p=>p[1]);
  const low=Math.floor(Math.min(...temperatures)/100)*100,high=Math.ceil(Math.max(...temperatures)/100)*100;
  const path=pilot.temperature.map(([t,temp],i)=>`${i?'L':'M'}${55+t/end*440},${155-(temp-low)/(high-low)*135}`).join(' ');
  document.getElementById('atomic-plot')!.innerHTML=`<title>Recorded temperature, kelvin, against time, picoseconds</title><path class="axis" d="M55 20V155H495"/><path class="curve" d="${path}"/><path id="atomic-cursor" class="snapshot-cursor"/><text x="45" y="25" text-anchor="end">${high} K</text><text x="45" y="155" text-anchor="end">${low} K</text><text x="55" y="178">0</text><text x="495" y="178" text-anchor="end">${end} ps</text>`;
  showAtomicFrame(0);
 }catch(error){
  if(revision!==atomicRevision||(error instanceof DOMException&&error.name==='AbortError'))return;
  element('atomic-status').textContent='The selected snapshot record could not be loaded.';
 }finally{
  if(atomicAbort===controller)atomicAbort=null;
  if(revision!==atomicRevision)return;
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))button.disabled=!scene;
  for(const id of ['atomic-play','atomic-position'])element<HTMLInputElement>(id).disabled=!scene||!pilot;
 }
}
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))button.addEventListener('click',()=>{const select=element<HTMLSelectElement>('transport-select');if(select.disabled)return;select.value=button.dataset.atomicRecord==='vacancy'?'l12vacancy1920':'l12extended';select.dispatchEvent(new Event('change'));});
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-atomic-record]'))if(!Object.hasOwn(atomicRecords,button.dataset.atomicRecord!))button.remove();
document.addEventListener('antares-transport-selected',event=>{
 const detail=(event as CustomEvent<{trajectory:AtomicRecord|null;data?:SicTransport|null}>).detail;
 const trajectory=detail.trajectory;
 if(trajectory){atomicLoad=loadPilot(trajectory,detail.data);return;}
 atomicRevision++;atomicAbort?.abort();atomicAbort=null;atomicLoad=Promise.resolve();
 pilot=undefined;atomicPlaying=false;updateAtomicPlayback();
 element<HTMLButtonElement>('open-atoms').disabled=true;
 for(const id of ['atomic-play','atomic-position'])element<HTMLInputElement>(id).disabled=true;
 element('atomic-plot').replaceChildren();element('atomic-status').textContent='No atom trajectory is shipped for the selected transport record.';
 if(view==='atoms'){view='particle';updateView();}
});
document.addEventListener('antares-open-selected-atoms',()=>{void atomicLoad.then(()=>{if(pilot){view='atoms';updateView();element('antares-scene').scrollIntoView({block:'start'});}});});
if(page==='materials'){mountThermalLesson(element('thermal-host'));void mountTransportLesson();}
mountAntaresWorkspace(page);
if(page==='materials')selectLayer('sic');
document.addEventListener('visibilitychange',syncAtomicTimer);
window.addEventListener('pagehide',event=>{if(!event.persisted){stopAtomicTimer();atomicAbort?.abort();scene?.dispose();}});
type LabelDomState={leftPx:number;topPx:number;anchorXPx:number;anchorYPx:number;hidden:boolean;internal:boolean;selected:boolean;text:string};
const labelState=new Map<HTMLButtonElement,LabelDomState>();
let previousLeaders='';
scene?.onFrame(time=>{
 if(!scene)return;
 if(playing){
  progress=Math.min(1,progress+(lastTime===undefined?0:Math.min(.1,(time-lastTime)/1000))/18);
  if(progress===1)playing=false;updateFlow();
 }
 lastTime=time;
 if(!labelButtons.length)return;
 const compactLabels=true;
 const width=sceneCanvas.clientWidth||1000,height=sceneCanvas.clientHeight||1000;
 let leadersDirty=false;
 const activeLeaders:{labelX:number;labelY:number;pointX:number;pointY:number;internal:boolean}[]=[];
 for(const button of labelButtons){
  const id=button.dataset.label as AntaresComponentId;
  const isSelected=id===selected;
  let state=labelState.get(button);
  if(compactLabels&&!isSelected){
   if(!state){
    button.hidden=true;button.classList.remove('is-selected');
    labelState.set(button,{leftPx:NaN,topPx:NaN,anchorXPx:NaN,anchorYPx:NaN,hidden:true,internal:false,selected:false,text:button.textContent??''});
    leadersDirty=true;
   }else{
    if(!state.hidden){button.hidden=true;state.hidden=true;leadersDirty=true;}
    if(state.selected){button.classList.remove('is-selected');state.selected=false;}
   }
   continue;
  }
  const point=scene.project(id),label=compactLabels?{x:.5,y:.08}:ANTARES_LABELS[id];
  const name=antaresLesson(id).name;
  const text=point.internal?`${name} · internal`:name;
  const hidden=(compactLabels&&!isSelected)||!point.visible||point.x<0||point.x>1||point.y<0||point.y>1;
  const leftPx=label.x*width,topPx=label.y*height,anchorXPx=point.x*width,anchorYPx=point.y*height;
  if(!state){
   state={leftPx:NaN,topPx:NaN,anchorXPx:NaN,anchorYPx:NaN,hidden:!hidden,internal:!point.internal,selected:!isSelected,text:''};
   labelState.set(button,state);
  }
  if(state.text!==text){button.textContent=text;state.text=text;}
  if(state.internal!==point.internal){button.classList.toggle('is-internal',point.internal);state.internal=point.internal;leadersDirty=true;}
  if(state.hidden!==hidden){button.hidden=hidden;state.hidden=hidden;leadersDirty=true;}
  if(state.selected!==isSelected){button.classList.toggle('is-selected',isSelected);state.selected=isSelected;}
  if(Number.isNaN(state.leftPx)||Math.abs(leftPx-state.leftPx)>.25){button.style.left=`${label.x*100}%`;state.leftPx=leftPx;leadersDirty=true;}
  if(Number.isNaN(state.topPx)||Math.abs(topPx-state.topPx)>.25){button.style.top=`${label.y*100}%`;state.topPx=topPx;leadersDirty=true;}
  if(!hidden){
   if(Number.isNaN(state.anchorXPx)||Math.abs(anchorXPx-state.anchorXPx)>.25||Number.isNaN(state.anchorYPx)||Math.abs(anchorYPx-state.anchorYPx)>.25){
    state.anchorXPx=anchorXPx;state.anchorYPx=anchorYPx;leadersDirty=true;
   }
   activeLeaders.push({labelX:label.x*1000,labelY:label.y*1000,pointX:point.x*1000,pointY:point.y*1000,internal:point.internal});
  }
 }
 if(leadersDirty&&labelLeaders){
  const markup=activeLeaders.map(item=>`<path class="${item.internal?'is-internal':''}" d="M${item.labelX} ${item.labelY}L${item.pointX} ${item.pointY}"/><circle cx="${item.pointX}" cy="${item.pointY}" r="3"/>`).join('');
  if(markup!==previousLeaders){labelLeaders.innerHTML=markup;previousLeaders=markup;}
 }
});

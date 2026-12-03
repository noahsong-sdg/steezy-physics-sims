import '../../ui/shell/tokens.css';
import '../../ui/shell/shell.css';
import './style.css';
import './view/apparatus.css';
import './centrifuge/fuel-playground.css';
import './beam/coupled-target.css';
import '../../ui/controls/precise-controls.css';
import './workspace.css';
import {mountAtomShell,STUDIES} from '../../ui/shell/shell.js';
import {setupPreciseControls} from '../../ui/controls/precise-controls.js';
import {setupFuelCentrifuge} from './centrifuge/fuel-centrifuge-ui.js';
import {setupMarathonModels} from './beam/marathon-ui.js';
import {setupApparatus} from './view/apparatus-ui.js';
import {fusionComponents} from './view/component-catalog.js';
import {sourceMotionState,targetMotionState} from './view/reactor-motion.js';
import {setupInspectorLearning} from './course/inspector-learning.js';
import {surfaceState} from './view/surface-state.js';

const shellHost=document.getElementById('atom-shell')!;
const stage=document.getElementById('marathon-stage')!;
const rail=document.getElementById('marathon-inspector')!;
let machine:'source'|'centrifuge'=new URL(location.href).searchParams.get('machine')==='source'?'source':'centrifuge';
let fuel:ReturnType<typeof setupFuelCentrifuge>|undefined;
let beam:ReturnType<typeof setupMarathonModels>|undefined;
let apparatus:ReturnType<typeof setupApparatus>|undefined;
let beamView:HTMLElement[]=[];
const beamTemplate=document.getElementById('beam-template') as HTMLTemplateElement;
const hosts=new Map<string,HTMLElement>();
const tabs=document.getElementById('marathon-tabs')!;
let selected='controls';
let learning:ReturnType<typeof setupInspectorLearning>;
function selectTab(key:string){
 selected=key;if(key==='learn')learning.show();
 for(const button of tabs.querySelectorAll<HTMLButtonElement>('button')){button.setAttribute('aria-selected',String(button.dataset.panel===key));button.tabIndex=button.dataset.panel===key?0:-1;}
 for(const [name,host]of hosts)host.hidden=name!==key;
 rail.dispatchEvent(new Event('mass-spinner:panel-visibility',{bubbles:true}));
}
for(const [key,label]of [['controls','Controls'],['plots','Plots'],['view','View'],['learn','Learn']]){
 const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.panel=key;button.setAttribute('role','tab');
 button.addEventListener('click',()=>selectTab(key));button.addEventListener('keydown',event=>{const choices=[...tabs.querySelectorAll<HTMLButtonElement>('button')],index=choices.indexOf(button);const next=event.key==='ArrowRight'?choices[(index+1)%choices.length]:event.key==='ArrowLeft'?choices[(index+choices.length-1)%choices.length]:null;if(next){event.preventDefault();selectTab(next.dataset.panel!);next.focus();}});tabs.append(button);
 const host=document.createElement('section');host.setAttribute('role','tabpanel');host.setAttribute('aria-label',label);hosts.set(key,host);rail.append(host);
}
function dockBeamDisplay(){
 beamView=beamView.filter(node=>node.isConnected);
 const heat=document.querySelector<HTMLElement>('#fusion-apparatus .reactor-heat');
 if(heat)document.getElementById('coupled-view-depth')!.append(heat);
 for(const panel of document.querySelectorAll<HTMLElement>('#fusion-apparatus .apparatus-state,#fusion-apparatus .reactor-processes')){
  if(!beamView.includes(panel))beamView.push(panel);
  if(machine==='source')hosts.get('view')!.append(panel);
 }
}
function mountMachine(){
 fuel?.setActive(machine==='centrifuge');beam?.setActive(machine==='source');
 const parked=document.getElementById('beam-host')!;
 parked.append(...stage.children);for(const [key,host]of hosts)if(key!=='learn')parked.append(...host.children);
 if(machine==='centrifuge'){
  fuel??=setupFuelCentrifuge({onControls:selector=>{selectTab('controls');const input=rail.querySelector<HTMLElement>(selector);for(let parent=input?.parentElement;parent;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;input?.scrollIntoView({block:'center'});input?.focus();},onResults:()=>selectTab('plots'),onInspect:()=>selectTab('view')});
  stage.append(fuel.nodes.render);hosts.get('controls')!.append(fuel.nodes.controls);hosts.get('plots')!.append(fuel.nodes.plots);hosts.get('view')!.append(fuel.nodes.view,fuel.nodes.inspect);
  document.getElementById('fuel-centrifuge')?.remove();fuel.setActive(true);
 }else{
  if(!beam){
   document.getElementById('beam-host')!.append(beamTemplate.content.cloneNode(true));
   apparatus=setupApparatus(document.getElementById('fusion-apparatus')!,{components:fusionComponents,onLoaded:dockBeamDisplay});apparatus.show('beam-target');beamView=[apparatus.readout,...document.querySelectorAll<HTMLElement>('#fusion-apparatus .apparatus-toolbar,#fusion-apparatus .apparatus-provenance,#fusion-apparatus .apparatus-state,#fusion-apparatus .reactor-processes')];
   beam=setupMarathonModels({active:true,coalesceInputs:true,onSource:value=>apparatus!.updateReactorState(sourceMotionState(value)),onState:value=>{
    apparatus!.updateSurfaceState(value?surfaceState({model:'beam-target',settings:value.result.config,result:value.result,acceptedModel:'beam-target',acceptedSettings:value.result.config,selectedState:value.state,source:value.source,acceptedSource:value.source}):null);
    if(value)apparatus!.updateReactorState(targetMotionState(value));
   },onStatus:value=>apparatus!.setPending(value.phase==='pending')});
  }
  stage.append(document.getElementById('fusion-apparatus')!);
  hosts.get('controls')!.append(document.querySelector('.fusion-inputs')!,beam.target.settings);
  hosts.get('view')!.append(beam.target.snapshot);
  dockBeamDisplay();
  hosts.get('plots')!.append(document.getElementById('coupled-target')!,document.getElementById('neutron-transport')!);
  hosts.get('view')!.append(...beamView);
  beam.setActive(true);
 }
 setupPreciseControls(rail);selectTab(selected);
 document.title=`Atom Planetarium — Marathon ${machine==='source'?'beam target':'plasma centrifuge'}`;
}
const shell=mountAtomShell(shellHost,{active:machine,siblings:['centrifuge','source'],onSelectStudy(id){
 if(id!=='source'&&id!=='centrifuge')return false;
 if(id!==machine){learning.cancel();machine=id;history.pushState(null,'',STUDIES[id].href);mountMachine();shell.setActive(id);}
 return true;
}});
window.addEventListener('popstate',()=>{learning.cancel();machine=new URL(location.href).searchParams.get('machine')==='source'?'source':'centrifuge';mountMachine();shell.setActive(machine);});
learning=setupInspectorLearning(hosts.get('learn')!,{showTab:selectTab,showMachine(value){if(machine===value)return;machine=value;history.pushState(null,'',STUDIES[value].href);mountMachine();shell.setActive(value);}});
mountMachine();learning.restoreLink();

// Keep enough room for the apparatus while allowing wider plots and long labels.
const workbench=document.querySelector<HTMLElement>('.marathon-workbench')!;
const separator=document.createElement('div');separator.className='marathon-resizer';
separator.setAttribute('role','separator');separator.setAttribute('aria-label','Inspector width');separator.setAttribute('aria-orientation','vertical');separator.setAttribute('aria-controls',rail.id);separator.tabIndex=0;
rail.before(separator);
let inspectorWidth=380;
function resizeInspector(width:number){
 const maximum=Math.max(280,Math.min(720,workbench.clientWidth-360));
 inspectorWidth=Math.max(280,Math.min(maximum,width));
 workbench.style.setProperty('--inspector-width',`${inspectorWidth}px`);
 separator.setAttribute('aria-valuemin','280');separator.setAttribute('aria-valuemax',String(maximum));separator.setAttribute('aria-valuenow',String(Math.round(inspectorWidth)));
 separator.setAttribute('aria-valuetext',`${Math.round(inspectorWidth)} pixels`);
}
separator.addEventListener('keydown',event=>{
 const width=event.key==='ArrowLeft'?inspectorWidth+20:event.key==='ArrowRight'?inspectorWidth-20:event.key==='Home'?280:event.key==='End'?720:null;
 if(width!==null){event.preventDefault();resizeInspector(width);}
});
separator.addEventListener('pointerdown',event=>{if(event.button!==0)return;separator.setPointerCapture(event.pointerId);event.preventDefault();});
separator.addEventListener('pointermove',event=>{if(separator.hasPointerCapture(event.pointerId))resizeInspector(workbench.getBoundingClientRect().right-event.clientX);});
separator.addEventListener('pointerup',event=>{if(separator.hasPointerCapture(event.pointerId))separator.releasePointerCapture(event.pointerId);});
const inspectorObserver=new ResizeObserver(()=>resizeInspector(inspectorWidth));inspectorObserver.observe(workbench);
resizeInspector(inspectorWidth);

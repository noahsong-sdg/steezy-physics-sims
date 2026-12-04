import {guideActions,guideExperiments} from './guide-topics.js';

type LearningOptions={showTab:(tab:string)=>void;showMachine:(machine:'centrifuge'|'source')=>void};
const plots:Record<string,string>={spinPlot:'spin',endSpin:'spin',composition:'composition',compositionPlot:'composition',separationPlot:'separation',momentum:'momentum',inertia:'inertia',density:'profile',collection:'cut',cut:'cut',work:'heat',thermalPlot:'thermal',thermalProfile:'thermalProfile',gasEnergy:'gasEnergy',gasPressure:'gasPressure',gasTemperature:'thermalProfile'};
const references:Record<string,string>={cascade:'/tutorial-04.html#stages',stageControls:'/tutorial-04.html#stages',stageExperiment:'/tutorial-04.html#stages',pumping:'/tutorial-04.html#pumping',pumpControls:'/tutorial-04.html#pumping',pumpingExperiment:'/tutorial-04.html#pumping',fuelInventory:'/tutorial-05.html#inventory',inventoryControls:'/tutorial-05.html#inventory',inventoryExperiment:'/tutorial-05.html#inventory',lithiumSurfaces:'/tutorial-03.html#limits',surfaceExperiment:'/tutorial-03.html#limits',magneticLeverage:'/tutorial-03.html#limits',fieldExperiment:'/tutorial-03.html#limits'};
const readingPages=new Set(['/learn.html','/plasma-modeling.html','/start.html','/guide.html','/tutorial-03.html','/tutorial-04.html','/tutorial-05.html','/tutorial-06.html','/tutorial-07.html','/studies.html','/equilibrium.html','/qualification.html','/how-it-works.html']);
const controls:Record<string,string>={current:'fuel-currentA',collisions:'fuel-collisionHz',drag:'fuel-dragHz',diffusion:'fuel-radialDiffusivityM2S',duration:'fuel-durationS',thermal:'fuel-thermal-enabled'};

/** Read the existing pages in place; tutorial actions operate the surrounding simulator. */
export function setupInspectorLearning(host:HTMLElement,{showTab,showMachine}:LearningOptions){
 const doc=host.ownerDocument,win=doc.defaultView!;
 let frame:HTMLIFrameElement|undefined,request=0;
 const toolbar=doc.createElement('nav');toolbar.className='inspector-learning-toolbar';toolbar.setAttribute('aria-label','Reading navigation');
 const contents=doc.createElement('button');contents.type='button';contents.textContent='Contents';
 const separate=doc.createElement('a');separate.textContent='Open separately ↗';separate.target='_blank';separate.rel='noopener';separate.href='/guide.html';
 separate.addEventListener('click',()=>{if(frame)separate.href=frame.contentWindow!.location.href;});
 toolbar.append(contents,separate);host.append(toolbar);
 function open(path:string){const url=new URL(path,win.location.origin);if(url.origin!==win.location.origin||!readingPages.has(url.pathname))throw new Error('Choose a page from Docs and tutorials.');ensure();showTab('learn');frame!.src=url.pathname+url.search+url.hash;}
 contents.addEventListener('click',()=>{request++;open('/learn.html');});
 function ensure(){
  if(frame)return;
  frame=doc.createElement('iframe');frame.title='Docs and tutorials';frame.src='/guide.html';
  frame.addEventListener('load',()=>{
   const reader=frame!.contentWindow!,url=reader.location;separate.href=url.pathname+url.search+url.hash;toolbar.hidden=false;
   reader.document.addEventListener('click',event=>{
    const link=(event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if(!link||link.origin!==win.location.origin||link.target==='_blank'||link.dataset.guideAction||link.dataset.guideSimulator||link.dataset.guideView||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    request++;
    const status=reader.document.getElementById('reader-status');if(status)status.textContent='';
   });
   let previous=reader.scrollY;
   reader.addEventListener('scroll',()=>{
    const position=reader.scrollY;
    const delta=position-previous;if(Math.abs(delta)<8&&position>32)return;
    if(position<=32||delta<0)toolbar.hidden=false;
    else if(position>64&&!toolbar.contains(doc.activeElement))toolbar.hidden=true;
    // Read after layout changes so bottom-of-page clamping is not treated as upward motion.
    previous=reader.scrollY;
   },{passive:true});
  });host.append(frame);
 }
 function control(id:string){
  showTab('controls');const input=doc.getElementById(id);if(!input)throw new Error('This setting is not available for the selected model.');
  for(let parent=input.parentElement;parent;parent=parent.parentElement)if(parent instanceof win.HTMLDetailsElement)parent.open=true;
  input.scrollIntoView({block:'nearest'});input.focus();
 }
 function plot(value:string){const input=doc.getElementById('fuel-plot') as HTMLSelectElement;if(![...input.options].some(option=>option.value===value))throw new Error('This reference is available in the tutorial, rather than the live plot menu.');input.value=value;input.dispatchEvent(new Event('change'));showTab('plots');}
 function seek(value:number){const input=doc.getElementById('fuel-motion-time') as HTMLInputElement;input.value=String(value);input.dispatchEvent(new Event('input'));}
 function click(selector:string){const button=doc.querySelector<HTMLButtonElement>(selector);if(!button||button.disabled)throw new Error('Wait for a valid calculated run before using this action.');button.click();}
 async function ready(){
  const button=doc.getElementById('fuel-export') as HTMLButtonElement;
  if(!button.disabled)return;
  await new Promise<void>((resolve,reject)=>{
   const observer=new MutationObserver(check);observer.observe(button,{attributes:true});check();
   function check(){if(!button.disabled){observer.disconnect();resolve();}else if(button.dataset.calculationState==='failed'){observer.disconnect();reject(new Error('Correct the simulation inputs before using this action.'));}}
  });
 }
 async function act(action:string,id:number){
  if(action==='equilibrium'){open('/equilibrium.html');return;}
  if(action==='temperature'||action==='rotation')throw new Error('The automatic 2× comparison is not available in this workspace. Use the equilibrium derivation in Contents to calculate this comparison.');
  if(references[action]){open(references[action]);return;}
  if(action==='collectionExperiment'){showMachine('centrifuge');await ready();if(id===request)plot('cut');return;}
  if(action==='modelInfo'){open('/qualification.html');return;}
  if(action==='beamLedger'||action==='beamDynamics'){showMachine('source');showTab('plots');if(action==='beamLedger'){const summary=[...doc.querySelectorAll<HTMLElement>('#coupled-target summary')].find(item=>item.textContent==='Balances');if(summary){(summary.parentElement as HTMLDetailsElement).open=true;summary.scrollIntoView({block:'nearest'});}}return;}
  if(Object.hasOwn(guideExperiments,action)){
   const example=guideExperiments[action as keyof typeof guideExperiments];showMachine('apparatus' in example?example.apparatus:'centrifuge');control(example.control.slice(1));return;
  }
  showMachine('centrifuge');
  if(controls[action]){control(controls[action]);return;}
  if(action==='controls'){showTab('controls');return;}
  if(['look','view','inspect'].includes(action)){showTab('view');return;}
  await ready();if(id!==request)return;
  if(plots[action]){plot(plots[action]);if(['endSpin','composition','collection'].includes(action))seek(Number((doc.getElementById('fuel-motion-time') as HTMLInputElement).max));return;}
  if(action==='axis'||action==='wall'){plot('composition');const input=doc.getElementById('fuel-sample-radius') as HTMLInputElement;input.value=action==='axis'?'0':'1';input.dispatchEvent(new Event('input'));return;}
  if(action==='spin'){plot('spin');seek(0);if(doc.getElementById('fuel-motion-play')!.getAttribute('aria-pressed')!=='true')click('#fuel-motion-play');return;}
  if(action==='currentExperiment'){click('#fuel-new-run');control('fuel-currentA');return;}
  if(action==='pin'){click('[aria-label="Pin accepted experiment as comparison A"]');return;}
  if(action==='newRun'){click('#fuel-new-run');return;}
  if(action==='cutPower'){if(doc.getElementById('fuel-power')!.getAttribute('aria-pressed')==='true')click('#fuel-power');return;}
 }
 win.addEventListener('message',event=>{
  if(!frame||event.origin!==win.location.origin||event.source!==frame.contentWindow)return;
  const data:unknown=event.data;if(!data||typeof data!=='object'||!('type' in data))return;
  if(data.type==='mass-spinner:guide-machine'&&'machine' in data&&(data.machine==='source'||data.machine==='centrifuge')){request++;showMachine(data.machine);showTab('controls');return;}
  if(data.type==='mass-spinner:guide-close'||data.type==='mass-spinner:guide-view'){request++;showTab('controls');return;}
  if(data.type!=='mass-spinner:guide-action'||!('action' in data)||typeof data.action!=='string'||!guideActions.has(data.action)||!('requestId' in data)||typeof data.requestId!=='string')return;
  const id=++request,requestId=data.requestId;
  const receipt=(status:string,message?:string)=>frame!.contentWindow!.postMessage({type:'mass-spinner:guide-result',requestId,status,message},win.location.origin);
  receipt('waiting');void act(data.action,id).then(()=>{if(id===request)receipt('executed');},error=>{if(id===request)receipt('rejected',error instanceof Error?error.message:String(error));});
 });
 function report(error:unknown){const status=doc.createElement('p');status.setAttribute('role','status');status.textContent=error instanceof Error?error.message:String(error);toolbar.after(status);showTab('learn');}
 return {show(){ensure();toolbar.hidden=false;},cancel(){request++;},restoreLink(){
  const params=new URLSearchParams(win.location.search),lesson=params.get('lesson'),action=params.get('try');
  try{if(lesson)open(lesson);if(action&&guideActions.has(action)){const id=++request;void act(action,id).catch(report);}}catch(error){report(error);}
 }};
}

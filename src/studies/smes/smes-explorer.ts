import { DEFAULT_EXPLORER_SCENARIO, evaluateExplorerScenario, type ExplorerScenario } from './smes-model.js';
import { MAGNET_ARCHITECTURES, CORNER_ROWS } from './smes-data.js';
import { mountSmesStage } from './smes-stage.js';

const money = (v:number|null) => v!==null&&Number.isFinite(v)?`$${v.toFixed(1)}M`:'Feasibility only';
const numeric=(v:number|null,digits=1)=>v!==null&&Number.isFinite(v)?v.toFixed(digits):'—';
export function mountSmesExplorer(host:HTMLElement, initial:ExplorerScenario, onChange:(state:ExplorerScenario)=>void, initialTab:'controls'|'course' = 'controls') {
  let state = {...initial}, cursor = 0;
  const abort = new AbortController(), signal = abort.signal;
  const families = ['A','B','C','D','E','F','G'];
  const familyNames = ['Toroid','Solenoid','Actively shielded pair','Shielded modules','Iron-bounded air gap','Force-balanced toroid','No-insulation pancake'];
  const tabs = ['Controls','Designs','Course','Goal'];
  const options = families.map((family,i)=>`<optgroup label="${family} · ${familyNames[i]}">${MAGNET_ARCHITECTURES.filter(a=>a.family===family).map(a=>`<option value="${a.id}">${a.label}</option>`).join('')}</optgroup>`).join('');
  host.innerHTML = `<div class="smes-workbench"><section class="smes-world"><div class="smes-stage" data-stage></div><footer class="smes-transport"><div class="smes-playback"><button type="button" data-play>Pause</button><button type="button" data-reset-view>Reset view</button><input aria-label="Inspect time" type="range" min="0" max="1000" value="0"><span class="smes-transport-time" data-instant>0.00 s</span></div><div class="smes-telemetry" data-telemetry></div></footer></section><div class="smes-splitter" role="separator" aria-orientation="vertical" aria-label="Resize inspector" tabindex="0" aria-valuemin="300" aria-valuemax="640" aria-valuenow="410"></div><aside class="smes-inspector" aria-label="SMES inspector"><div class="smes-tabs" role="tablist" aria-label="Inspector">${tabs.map((name,i)=>`<button role="tab" id="smes-tab-${i}" aria-controls="smes-panel-${i}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-tab="${i}">${name}</button>`).join('')}</div><section role="tabpanel" data-panel="controls" id="smes-panel-0" aria-labelledby="smes-tab-0"><label>Magnet architecture<select aria-label="Magnet architecture" data-architecture>${options}</select></label><p data-design></p><div class="smes-controls"></div></section><section role="tabpanel" data-panel="designs" id="smes-panel-1" aria-labelledby="smes-tab-1" hidden><p data-design-tradeoff></p><details><summary>Hardware &amp; cryogenics</summary><p data-hardware-design></p><div class="smes-readouts" data-physics></div><p data-attraction></p><p data-tradeoff></p></details><div class="smes-design-list">${families.map((family,i)=>`<section><h3>${family} · ${familyNames[i]}</h3>${MAGNET_ARCHITECTURES.filter(a=>a.family===family).map(a=>`<button data-variant="${a.id}" aria-pressed="false">${a.label}</button>`).join('')}</section>`).join('')}</div><a class="smes-gallery-link" href="#gallery">Open full Magnet designs gallery ↗</a></section><section role="tabpanel" data-panel="course" id="smes-panel-2" aria-labelledby="smes-tab-2" hidden><div data-course-host></div></section><section role="tabpanel" data-panel="goal" id="smes-panel-3" aria-labelledby="smes-tab-3" hidden><h1>SMES energy storage</h1><p>Can a superconducting magnetic field smooth the pulsed demand of a 20 MW AI training cluster at a lower twenty-year cost than supercapacitors?</p><p>Switch magnet geometries to explore how field strength, usable energy, magnetic pressure and cryogenic power shape that comparison. The 3D flux particles illustrate field geometry and energy state; quantitative results come from the recorded economic and physics model.</p><details><summary>Scope &amp; Trust</summary><h2>What this solves</h2><p>A prescribed pulsed cluster load is split between grid and storage by a low-pass controller. Stored energy, current floor, magnetic pressure, cryogenic wall power and twenty-year costs connect the selected design to that duty.</p><h2>Numerical verification</h2><p>Tests check pulse-energy and magnetic-pressure formulas, usable-energy and NI supply limits, recorded duty summaries and parameter sensitivity. The trace uses the full 1 ms duty calculation; these checks establish numerical consistency, not experimental performance.</p><h2>What is omitted</h2><p>The comparison holds the load and economic assumptions fixed. It omits a coupled coil stress, quench protection and grid transient solution. The 3D field particles illustrate geometry rather than solving Maxwell’s equations.</p><h2>What measurements would calibrate it</h2><p>Measured cluster power traces, converter efficiency across load, coil AC losses, cryocooler input power and installed-system quotes would calibrate the duty and cost comparison. Coil tests would constrain current, temperature and protection limits.</p></details><nav aria-label="Go deeper"><h2>Go deeper</h2><ul><li><a href="#win-1">Economic possibilities presentation <span>7-slide interactive deck</span></a></li><li><a href="#gallery">Magnet designs gallery <span>13 competed variants</span></a></li><li><a href="#course" data-open-course>8-lesson SMES course <span>Predict-before-formula course</span></a></li><li><a href="#reference">Reference &amp; case studies <span>19 tables · 12 equations · 20 sources</span></a></li></ul></nav></section></aside></div>`;
  const q = <T extends Element>(s:string) => host.querySelector<T>(s)!;
  const workbench = q<HTMLElement>('.smes-workbench');
  const splitter = q<HTMLElement>('.smes-splitter');
  let inspectorWidth = 410;
  function resizeInspector(width:number) {
    inspectorWidth = Math.max(300,Math.min(640,Math.round(width)));
    workbench.style.setProperty('--smes-inspector-width',`${inspectorWidth}px`);
    splitter.setAttribute('aria-valuenow',String(inspectorWidth));
  }
  let drag: {pointerId:number; x:number; width:number}|null = null;
  splitter.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();
    drag={pointerId:e.pointerId,x:e.clientX,width:inspectorWidth};
    splitter.setPointerCapture(e.pointerId);
    splitter.focus();
  },{signal});
  splitter.addEventListener('pointermove',e=>{
    if(drag?.pointerId===e.pointerId)resizeInspector(drag.width+drag.x-e.clientX);
  },{signal});
  const endResize=(e:PointerEvent)=>{
    if(drag?.pointerId!==e.pointerId)return;
    drag=null;
    if(splitter.hasPointerCapture(e.pointerId))splitter.releasePointerCapture(e.pointerId);
  };
  splitter.addEventListener('pointerup',endResize,{signal});
  splitter.addEventListener('pointercancel',endResize,{signal});
  splitter.addEventListener('lostpointercapture',()=>{drag=null;},{signal});
  splitter.addEventListener('keydown',e=>{
    const widths:Record<string,number>={ArrowLeft:inspectorWidth+24,ArrowRight:inspectorWidth-24,Home:300,End:640};
    const width=widths[e.key];
    if(width===undefined)return;
    e.preventDefault();resizeInspector(width);
  },{signal});
  const stage = mountSmesStage(q<HTMLElement>('[data-stage]'));
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, frame = 0, previous = performance.now();
  let courseCleanup:(()=>void)|undefined, courseLoading = false;
  function selectTab(index:number) {
    if(index===2&&!courseLoading){
      courseLoading=true;
      void import('./smes-course.js').then(({mountSmesCourse})=>{
        if(!signal.aborted)courseCleanup=mountSmesCourse(q<HTMLElement>('[data-course-host]'));
      }).catch(()=>{if(!signal.aborted)location.reload();});
    }
    host.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((button,i)=>{button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;});
    host.querySelectorAll<HTMLElement>('.smes-inspector > [role=tabpanel]').forEach((panel,i)=>{panel.hidden=i!==index;});
  }
  function playback(){const button=q<HTMLButtonElement>('[data-play]');button.textContent=paused?'Play':'Pause';button.setAttribute('aria-pressed',String(!paused));}
  const controls = q<HTMLElement>('.smes-controls');
  const sliders = [ ['fcHz','Smoothing corner',Math.log(CORNER_ROWS[0].fcHz),0,.01], ['fieldT','Peak field',2,8,.1], ['sMin','Minimum current fraction',.3,.9,.01], ['tapePriceUSDm','REBCO tape price',0,60,1], ['supercapPriceUSDkWh','Supercapacitor price',3000,40000,100] ] as const;
  controls.innerHTML = sliders.map(([key,label,min,max,step])=>`<label data-control="${key}">${label}<output></output><input aria-label="${label}" data-key="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`).join('');
  let result = evaluateExplorerScenario(state);
  function excerpt(){const t=result.trace,n=t.timeS.findIndex(v=>v>20),end=n<0?t.timeS.length:n;return {...t,timeS:t.timeS.slice(0,end),loadMW:t.loadMW.slice(0,end),gridMW:t.gridMW.slice(0,end),storeMW:t.storeMW.slice(0,end),energyMJ:t.energyMJ.slice(0,end)};}
  let trace = excerpt(), energyLow = Math.min(...trace.energyMJ), energyHigh = Math.max(...trace.energyMJ);
  function inspect() {
    const t=trace, clamped=Math.max(0,Math.min(1,cursor)), i=Math.round(clamped*(t.timeS.length-1));
    q<HTMLElement>('[data-instant]').textContent=`${t.timeS[i].toFixed(2)} s`;
    q<HTMLInputElement>('[aria-label="Inspect time"]').value=String(Math.round(clamped*1000));
    const a=MAGNET_ARCHITECTURES.find(a=>a.id===state.architectureId)!;
    const low=energyLow, high=energyHigh;
    stage.update({svgFamily:a.svgFamily, conductor:a.conductor, fieldT:a.fieldRangeT?state.fieldT:(a.fieldT??state.fieldT), energyNorm:state.sMin**2+(1-state.sMin**2)*(t.energyMJ[i]-low)/Math.max(1,high-low), storePowerNorm:t.storeMW[i]/Math.max(1,result.trace.peakMW), cutaway:true, paused:paused||motion.matches});
  }
  function render() {
    result=evaluateExplorerScenario(state);
    trace=excerpt(); energyLow=Math.min(...trace.energyMJ); energyHigh=Math.max(...trace.energyMJ);
    const a=MAGNET_ARCHITECTURES.find(a=>a.id===state.architectureId)!;
    q<HTMLSelectElement>('[data-architecture]').value=state.architectureId;
    host.querySelectorAll<HTMLButtonElement>('[data-variant]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.variant===state.architectureId)));
    q<HTMLElement>('[data-attraction]').textContent=a.attraction;
    q<HTMLElement>('[data-tradeoff]').textContent=a.whyItLost;
    q<HTMLElement>('[data-design-tradeoff]').textContent=`${a.label} · Why it lost: ${a.whyItLost}`;
    const metric=(label:string,value:string)=>`<div><span>${label}</span><strong>${value}</strong></div>`;
    q<HTMLElement>('[data-telemetry]').innerHTML=metric('Selected SMES (20 yr)',money(result.costs.smes.totalM))+metric('Supercapacitor (20 yr)',money(result.costs.supercap.totalM))+metric('Magnetic pressure',result.magneticPressureMPa===null?'—':`${numeric(result.magneticPressureMPa)} MPa`)+metric('Cryo wall power',result.wallPowerKW===null?'—':`${numeric(result.wallPowerKW)} kW`);
    const design=`${a.label} · ${state.bus==='dc'?'800 V DC bus':'Grid connection'}`;
    q<HTMLElement>('[data-design]').textContent=design;
    q<HTMLElement>('[data-hardware-design]').textContent=design;
    for(const [key] of sliders) {
      const label=q<HTMLLabelElement>(`[data-control="${key}"]`), input=label.querySelector('input')!;

      if(key==='fieldT'){input.disabled=!a.fieldRangeT;if(a.fieldRangeT){input.min=String(a.fieldRangeT[0]);input.max=String(a.fieldRangeT[1]);}}
      input.value=String(key==='fcHz'?Math.log(state[key]):state[key]);
      label.querySelector('output')!.textContent=key==='fieldT'&&!a.fieldRangeT?'—':key==='fcHz'?`${state.fcHz.toFixed(2)} Hz`:key==='fieldT'?`${state.fieldT.toFixed(1)} T`:key==='tapePriceUSDm'?`$${state[key]}/m`:key==='supercapPriceUSDkWh'?`$${state[key].toLocaleString()}/kWh`:state[key].toFixed(2);
    }
    q<HTMLElement>('[data-physics]').innerHTML=`<span>Bus<strong>${state.bus==='dc'?'800 V DC':'Grid connection'}</strong></span><span>Usable fraction<strong>${numeric(result.usableFraction*100)}%</strong></span><span>Magnetic pressure<strong>${numeric(result.magneticPressureMPa)} MPa</strong></span><span>Cycling heat → wall<strong>${numeric(result.coldLossW,0)} W → ${numeric(result.wallPowerKW)} kW</strong></span><span>Storage-side converter<strong>${numeric(result.storageSideRatingMVA)} MVA</strong></span>`;
    inspect();
  }
  function change(next:ExplorerScenario){cancelAnimationFrame(pendingFrame);pendingFrame=0;state={...next};render();onChange({...state});}
  let pendingFrame = 0;
  controls.addEventListener('input',e=>{
    const el=e.target as HTMLInputElement, key=el.dataset.key as keyof ExplorerScenario;
    state={...state,[key]:key==='fcHz'?Math.exp(Number(el.value)):Number(el.value)};
    onChange({...state});
    if(!pendingFrame)pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;render();});
  },{signal});
  q<HTMLInputElement>('[aria-label="Inspect time"]').addEventListener('input',e=>{paused=true;playback();cursor=Number((e.target as HTMLInputElement).value)/1000;inspect();},{signal});
  function architecture(id:string){const a=MAGNET_ARCHITECTURES.find(a=>a.id===id)!;change({...state,architectureId:id,fieldT:a.fieldT??DEFAULT_EXPLORER_SCENARIO.fieldT});}
  q<HTMLSelectElement>('[data-architecture]').addEventListener('change',e=>architecture((e.target as HTMLSelectElement).value),{signal});
  host.querySelectorAll<HTMLButtonElement>('[data-variant]').forEach(button=>button.addEventListener('click',()=>architecture(button.dataset.variant!),{signal}));
  host.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((button,index)=>{
    button.addEventListener('click',()=>selectTab(index),{signal});
    button.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const next=(index+(e.key==='ArrowRight'?1:3))%4;selectTab(next);q<HTMLButtonElement>(`[data-tab="${next}"]`).focus();}},{signal});
  });
  q<HTMLButtonElement>('[data-play]').addEventListener('click',()=>{paused=!paused;playback();inspect();},{signal});
  q<HTMLButtonElement>('[data-reset-view]').addEventListener('click',()=>stage.resetCamera(),{signal});
  motion.addEventListener('change',()=>{if(motion.matches){paused=true;playback();inspect();}},{signal});
  function tick(now:number){const dt=Math.max(0,Math.min(.1,(now-previous)/1000));previous=now;if(!paused&&!motion.matches){cursor=(cursor+dt/20)%1;inspect();}frame=requestAnimationFrame(tick);}
  q<HTMLAnchorElement>('[data-open-course]').addEventListener('click',()=>selectTab(2),{signal});
  render();playback();selectTab(initialTab==='course'?2:0);frame=requestAnimationFrame(tick);
  return Object.assign(()=>{cancelAnimationFrame(frame);cancelAnimationFrame(pendingFrame);abort.abort();courseCleanup?.();stage.dispose();host.replaceChildren();},{selectTab:(tab:'controls'|'course')=>selectTab(tab==='course'?2:0)});
}

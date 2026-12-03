import { DEFAULT_EXPLORER_SCENARIO, evaluateExplorerScenario, type ExplorerScenario } from './smes-model.js';
import { MAGNET_ARCHITECTURES, CORNER_ROWS } from './smes-data.js';
import { mountSmesStage } from './smes-stage.js';

const money = (v:number|null) => v!==null&&Number.isFinite(v)?`$${v.toFixed(1)}M`:'Feasibility only';
const numeric=(v:number|null,digits=1)=>v!==null&&Number.isFinite(v)?v.toFixed(digits):'—';
export function mountSmesExplorer(host:HTMLElement, initial:ExplorerScenario, onChange:(state:ExplorerScenario)=>void) {
  let state = {...initial}, cursor = 0;
  const abort = new AbortController(), signal = abort.signal;
  const families = ['A','B','C','D','E','F','G'];
  const familyNames = ['Toroid','Solenoid','Actively shielded pair','Shielded modules','Iron-bounded air gap','Force-balanced toroid','No-insulation pancake'];
  const tabs = ['Controls','Plots','Designs','Goal'];
  const options = families.map((family,i)=>`<optgroup label="${family} · ${familyNames[i]}">${MAGNET_ARCHITECTURES.filter(a=>a.family===family).map(a=>`<option value="${a.id}">${a.label}</option>`).join('')}</optgroup>`).join('');
  host.innerHTML = `<div class="smes-workbench"><section class="smes-world"><div class="smes-stage" data-stage></div><footer class="smes-transport"><div class="smes-playback"><button type="button" data-play>Pause</button><button type="button" data-cutaway aria-pressed="true">Cutaway</button><button type="button" data-reset-view>Reset view</button><input aria-label="Inspect time" type="range" min="0" max="1000" value="0"><span class="smes-transport-time" data-instant>0.00 s</span></div><div class="smes-telemetry" data-telemetry></div></footer></section><div class="smes-splitter" role="separator" aria-orientation="vertical" aria-label="Resize inspector" tabindex="0" aria-valuemin="300" aria-valuemax="560" aria-valuenow="390"></div><aside class="smes-inspector" aria-label="SMES inspector"><div class="smes-tabs" role="tablist" aria-label="Inspector">${tabs.map((name,i)=>`<button role="tab" id="smes-tab-${i}" aria-controls="smes-panel-${i}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-tab="${i}">${name}</button>`).join('')}</div><section role="tabpanel" data-panel="controls" id="smes-panel-0" aria-labelledby="smes-tab-0"><label>Magnet architecture<select aria-label="Magnet architecture" data-architecture>${options}</select></label><p data-design></p><div class="smes-controls"></div><p data-cause hidden></p><details open><summary>Presets &amp; cost basis</summary><div class="smes-tools" aria-label="Comparison presets">${['Central','ERCOT study duty','NbTi median','800 V bus'].map((s,i)=>`<button data-preset="${i}">${s}</button>`).join('')}</div><div class="smes-tools" role="group" aria-label="Magnet cost basis"><button data-basis="bottom-up">Bottom-up</button><button data-basis="built-median">Built-magnet median</button></div></details><details><summary>Hardware &amp; cryogenics</summary><p data-hardware-design></p><div class="smes-readouts" data-physics></div><p data-attraction></p><p data-tradeoff></p></details></section><section role="tabpanel" data-panel="plots" id="smes-panel-1" aria-labelledby="smes-tab-1" hidden><figure><figcaption>Power moving through the store · MW and MJ</figcaption><div data-power></div><p class="smes-plot-hint">Load, grid and store traces share the recorded duty. The dotted vertical cursor follows playback inspection time.</p></figure><figure><figcaption>What smoothing costs over twenty years · 2026 M USD</figcaption><div data-cost></div><p class="smes-plot-hint">Select a cost segment to highlight the control that drives it.</p></figure></section><section role="tabpanel" data-panel="designs" id="smes-panel-2" aria-labelledby="smes-tab-2" hidden><p data-design-tradeoff></p><div class="smes-design-list">${families.map((family,i)=>`<section><h3>${family} · ${familyNames[i]}</h3>${MAGNET_ARCHITECTURES.filter(a=>a.family===family).map(a=>`<button data-variant="${a.id}" aria-pressed="false">${a.label}</button>`).join('')}</section>`).join('')}</div><a class="smes-gallery-link" href="#gallery">Open full Magnet designs gallery ↗</a></section><section role="tabpanel" data-panel="goal" id="smes-panel-3" aria-labelledby="smes-tab-3" hidden><h1>A magnetic flywheel for a 20 MW cluster</h1><p>Can a superconducting magnetic field smooth the pulsed demand of a 20 MW AI training cluster at a lower twenty-year cost than supercapacitors?</p><p>Switch magnet geometries to explore how field strength, usable energy, magnetic pressure and cryogenic power shape that comparison. The 3D flux particles illustrate field geometry and energy state; quantitative results come from the recorded economic and physics model.</p><nav aria-label="Go deeper"><h2>Go deeper</h2><ul><li><a href="#win-1">Economic possibilities presentation <span>7-slide interactive deck</span></a></li><li><a href="#gallery">Magnet designs gallery <span>13 competed variants</span></a></li><li><a href="#course">8-lesson SMES course <span>Predict-before-formula course</span></a></li><li><a href="#reference">Reference &amp; case studies <span>19 tables · 12 equations · 20 sources</span></a></li></ul></nav></section></aside></div>`;
  const q = <T extends Element>(s:string) => host.querySelector<T>(s)!;
  const workbench = q<HTMLElement>('.smes-workbench');
  const splitter = q<HTMLElement>('.smes-splitter');
  let inspectorWidth = 390;
  function resizeInspector(width:number) {
    inspectorWidth = Math.max(300,Math.min(560,Math.round(width)));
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
    const widths:Record<string,number>={ArrowLeft:inspectorWidth+24,ArrowRight:inspectorWidth-24,Home:300,End:560};
    const width=widths[e.key];
    if(width===undefined)return;
    e.preventDefault();resizeInspector(width);
  },{signal});
  const stage = mountSmesStage(q<HTMLElement>('[data-stage]'));
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, cutaway = true, frame = 0, previous = performance.now();
  function selectTab(index:number) {
    host.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((button,i)=>{button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;});
    host.querySelectorAll<HTMLElement>('[role=tabpanel]').forEach((panel,i)=>{panel.hidden=i!==index;});
  }
  function playback(){const button=q<HTMLButtonElement>('[data-play]');button.textContent=paused?'Play':'Pause';button.setAttribute('aria-pressed',String(!paused));}
  const controls = q<HTMLElement>('.smes-controls');
  const sliders = [ ['fcHz','Smoothing corner',Math.log(CORNER_ROWS[0].fcHz),0,.01], ['fieldT','Peak field',2,8,.1], ['sMin','Minimum current fraction',.3,.9,.01], ['tapePriceUSDm','REBCO tape price',0,60,1], ['supercapPriceUSDkWh','Supercapacitor price',3000,40000,100] ] as const;
  controls.innerHTML = sliders.map(([key,label,min,max,step])=>`<label data-control="${key}">${label}<output></output><input aria-label="${label}" data-key="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`).join('');
  const power = q<HTMLElement>('[data-power]'), cost = q<HTMLElement>('[data-cost]');
  let result = evaluateExplorerScenario(state);
  function excerpt(){const t=result.trace,n=t.timeS.findIndex(v=>v>20),end=n<0?t.timeS.length:n;return {...t,timeS:t.timeS.slice(0,end),loadMW:t.loadMW.slice(0,end),gridMW:t.gridMW.slice(0,end),storeMW:t.storeMW.slice(0,end),energyMJ:t.energyMJ.slice(0,end)};}
  let trace = excerpt(), energyLow = Math.min(...trace.energyMJ), energyHigh = Math.max(...trace.energyMJ);
  function inspect() {
    const t=trace, clamped=Math.max(0,Math.min(1,cursor)), i=Math.round(clamped*(t.timeS.length-1)), x=12+clamped*336;
    power.querySelectorAll('[data-cursor]').forEach(el=>{el.setAttribute('x1',String(x));el.setAttribute('x2',String(x));});
    q<HTMLElement>('[data-instant]').textContent=`${t.timeS[i].toFixed(2)} s`;
    q<HTMLInputElement>('[aria-label="Inspect time"]').value=String(Math.round(clamped*1000));
    const a=MAGNET_ARCHITECTURES.find(a=>a.id===state.architectureId)!;
    const low=energyLow, high=energyHigh;
    stage.update({svgFamily:a.svgFamily, conductor:a.conductor, fieldT:a.fieldRangeT?state.fieldT:(a.fieldT??state.fieldT), energyNorm:state.sMin**2+(1-state.sMin**2)*(t.energyMJ[i]-low)/Math.max(1,high-low), storePowerNorm:t.storeMW[i]/Math.max(1,result.trace.peakMW), cutaway, paused:paused||motion.matches});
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
    host.querySelectorAll<HTMLButtonElement>('[data-basis]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.basis===state.costBasis)));
    const t=excerpt(), x=(i:number)=>12+i/(t.timeS.length-1)*336;
    const path=(values:number[], y:(v:number)=>number)=>{const stride=Math.max(1,Math.ceil(values.length/500));return values.flatMap((v,i)=>i%stride===0||i===values.length-1?[`${i?'L':'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`]:[]).join(' ');};
    const energyMin=t.energyMJ.reduce((a,b)=>Math.min(a,b),Infinity),energyMax=t.energyMJ.reduce((a,b)=>Math.max(a,b),-Infinity);
    const loadY=(v:number)=>98-v*2.6, storeY=(v:number)=>152-v*1.5, energyY=(v:number)=>244-(v-energyMin)/Math.max(1,energyMax-energyMin)*48;
    const mean=t.gridMW.reduce((a,b)=>a+b,0)/t.gridMW.length;
    power.innerHTML=`<svg viewBox="0 0 360 270" role="img" aria-label="Synchronized cluster load, grid demand, signed storage power and stored energy"><rect x="12" y="${loadY(mean+5)}" width="336" height="26" fill="var(--ap-muted)" opacity=".12"/><text x="12" y="14">Load — · Grid ━ · MW · 10 MW band</text><path d="${path(t.loadMW,loadY)}" fill="none" stroke="var(--ap-muted)" stroke-dasharray="3 3"/><path d="${path(t.gridMW,loadY)}" fill="none" stroke="var(--ap-accent)" stroke-width="1.6"/><path d="M12,152 ${path(t.storeMW,storeY).replace(/^M/,'L')} L348,152 Z" fill="var(--ap-accent)" opacity=".3"/><path d="M12,152 H348" stroke="var(--ap-line)"/><text x="12" y="122">Store (MW): supplies ↑ / absorbs ↓</text><path d="${path(t.energyMJ,energyY)}" fill="none" stroke="var(--ap-ink)" stroke-width="1.6"/><text x="12" y="188">Stored energy (MJ) · Δ ${t.energyRangeMJ.toFixed(1)}</text><text x="12" y="264">0 s</text><text x="130" y="264">Time (s)</text><text x="322" y="264">${t.timeS.at(-1)!.toFixed(0)} s</text><line data-cursor x1="12" x2="12" y1="20" y2="250" stroke="var(--ap-ink)" stroke-dasharray="2 4" opacity=".7"/></svg>`;
    const rows=[['Selected SMES',result.costs.smes],['Supercapacitor',result.costs.supercap],['Site LFP',result.costs.lfp]] as const;
    const max=Math.max(1,...rows.map(([,v])=>v.totalM!==null&&Number.isFinite(v.totalM)?v.totalM:0))*1.08;
    cost.innerHTML=`<svg viewBox="0 0 360 198" aria-label="Twenty year cost comparison">${rows.map(([label,v],i)=>{let left=0;const top=22+i*56, totalW=(v.totalM??0)/max*250;return `<text x="0" y="${top-6}">${label}</text><text x="${Math.min(358,totalW+8)}" y="${top+15}">${money(v.totalM)}</text>`+(v.converterM===null||v.storageM===null||v.operationsM===null?`<rect x="0" y="${top}" width="${totalW}" height="20" fill="var(--ap-muted)"/>`:(['converterM','storageM','operationsM'] as const).map((key,j)=>{const w=v[key]!==null&&Number.isFinite(v[key])?v[key]/max*250:0, segment=`<rect role="button" tabindex="0" aria-label="${label} ${['converter','storage hardware','operations'][j]} ${money(v[key])}" data-segment="${j}" data-row="${i}" x="${left}" y="${top}" width="${w}" height="20" fill="var(--ap-${['muted','accent','ink'][j]})" opacity="${j===2?.65:1}"/>`;left+=w;return segment;}).join(''));}).join('')}<text x="0" y="192">2026 M USD · Converter / Hardware / Operations</text></svg>`;
    q<HTMLElement>('[data-physics]').innerHTML=`<span>Bus<strong>${state.bus==='dc'?'800 V DC':'Grid connection'}</strong></span><span>Usable fraction<strong>${numeric(result.usableFraction*100)}%</strong></span><span>Magnetic pressure<strong>${numeric(result.magneticPressureMPa)} MPa</strong></span><span>Cycling heat → wall<strong>${numeric(result.coldLossW,0)} W → ${numeric(result.wallPowerKW)} kW</strong></span><span>Storage-side converter<strong>${numeric(result.storageSideRatingMVA)} MVA</strong></span>`;
    inspect();
  }
  function change(next:ExplorerScenario){state={...next};render();onChange({...state});}
  controls.addEventListener('input',e=>{const el=e.target as HTMLInputElement, key=el.dataset.key as keyof ExplorerScenario;change({...state,[key]:key==='fcHz'?Math.exp(Number(el.value)):Number(el.value)});},{signal});
  host.querySelectorAll<HTMLButtonElement>('[data-basis]').forEach(b=>b.addEventListener('click',()=>change({...state,costBasis:b.dataset.basis as ExplorerScenario['costBasis']}),{signal}));
  host.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(button=>button.addEventListener('click',()=>{const i=Number(button.dataset.preset), next={...DEFAULT_EXPLORER_SCENARIO};if(i===1)next.fcHz=.05;if(i===2){next.architectureId='nbti-solenoid';next.fieldT=5.5;next.sMin=.87;next.costBasis='built-median';}if(i===3)next.bus='dc';change(next);},{signal}));
  q<HTMLInputElement>('[aria-label="Inspect time"]').addEventListener('input',e=>{paused=true;playback();cursor=Number((e.target as HTMLInputElement).value)/1000;inspect();},{signal});
  function point(e:PointerEvent){paused=true;playback();const box=power.querySelector('svg')!.getBoundingClientRect();cursor=Math.max(0,Math.min(1,((e.clientX-box.left)/box.width*360-12)/336));inspect();}
  power.addEventListener('pointerdown',e=>{power.setPointerCapture(e.pointerId);point(e);},{signal});power.addEventListener('pointermove',e=>{if(e.buttons)point(e);},{signal});
  function highlight(e:Event) {
    const segment=(e.target as Element).closest('[data-segment]');
    if(!segment)return;
    const part=Number(segment.getAttribute('data-segment')), row=Number(segment.getAttribute('data-row'));
    const key=row===2||row===1&&part===0?'fcHz':row===1?'supercapPriceUSDkWh':['sMin','tapePriceUSDm','fieldT'][part];
    const explanation=row===2?'Smoothing corner changes the storage duty and incremental battery wear.':row===1?(part===0?'Smoothing corner changes peak power and supercapacitor converter sizing.':part===1?'Supercapacitor price changes bank hardware cost.':'Supercapacitor bank price changes lifetime maintenance cost.'):['Minimum current changes storage-side converter rating.','Conductor price and magnetic field change storage hardware cost.','Field and cycling duty change cooling and operating electricity.'][part];
    selectTab(0);
    controls.querySelectorAll('[data-highlight]').forEach(el=>el.removeAttribute('data-highlight'));
    const control=q<HTMLElement>(`[data-control="${key}"]`);
    control.setAttribute('data-highlight','');
    control.querySelector('input')!.focus();
    const cause=q<HTMLElement>('[data-cause]');cause.hidden=false;cause.textContent=explanation;
  }
  cost.addEventListener('click',highlight,{signal});cost.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();highlight(e);}},{signal});
  function architecture(id:string){const a=MAGNET_ARCHITECTURES.find(a=>a.id===id)!;change({...state,architectureId:id,fieldT:a.fieldT??DEFAULT_EXPLORER_SCENARIO.fieldT});}
  q<HTMLSelectElement>('[data-architecture]').addEventListener('change',e=>architecture((e.target as HTMLSelectElement).value),{signal});
  host.querySelectorAll<HTMLButtonElement>('[data-variant]').forEach(button=>button.addEventListener('click',()=>architecture(button.dataset.variant!),{signal}));
  host.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((button,index)=>{
    button.addEventListener('click',()=>selectTab(index),{signal});
    button.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const next=(index+(e.key==='ArrowRight'?1:3))%4;selectTab(next);q<HTMLButtonElement>(`[data-tab="${next}"]`).focus();}},{signal});
  });
  q<HTMLButtonElement>('[data-play]').addEventListener('click',()=>{paused=!paused;playback();inspect();},{signal});
  q<HTMLButtonElement>('[data-cutaway]').addEventListener('click',e=>{cutaway=!cutaway;(e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(cutaway));inspect();},{signal});
  q<HTMLButtonElement>('[data-reset-view]').addEventListener('click',()=>stage.resetCamera(),{signal});
  motion.addEventListener('change',()=>{if(motion.matches){paused=true;playback();inspect();}},{signal});
  function tick(now:number){const dt=Math.max(0,Math.min(.1,(now-previous)/1000));previous=now;if(!paused&&!motion.matches){cursor=(cursor+dt/20)%1;inspect();}frame=requestAnimationFrame(tick);}
  render();playback();frame=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(frame);abort.abort();stage.dispose();host.replaceChildren();};
}

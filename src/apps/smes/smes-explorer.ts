import { DEFAULT_EXPLORER_SCENARIO, evaluateExplorerScenario, type ExplorerScenario } from './smes-model.js';
import { MAGNET_ARCHITECTURES, CORNER_ROWS } from './smes-data.js';

const money = (v:number|null) => v!==null&&Number.isFinite(v)?`$${v.toFixed(1)}M`:'Unavailable';
const numeric=(v:number|null,digits=1)=>v!==null&&Number.isFinite(v)?v.toFixed(digits):'—';
export function mountSmesExplorer(host:HTMLElement, initial:ExplorerScenario, onChange:(state:ExplorerScenario)=>void) {
  let state = {...initial}, cursor = 0;
  const abort = new AbortController(), signal = abort.signal;
  host.innerHTML = `<section class="smes-live"><h2>A training cluster pulses. Can a magnet make the grid see a steady load?</h2><p>Move the smoothing control. Watch where the missing power goes.</p><div class="smes-tools" aria-label="Comparison presets">${['Central','ERCOT study duty','NbTi median','800 V bus'].map((s,i)=>`<button data-preset="${i}">${s}</button>`).join('')}</div><p data-design></p><div class="smes-controls"></div><div class="smes-tools" role="group" aria-label="Magnet cost basis"><button data-basis="bottom-up">Bottom-up</button><button data-basis="built-median">Built-magnet median</button></div><figure><figcaption>Power moving through the store · MW and MJ</figcaption><div data-power></div><label>Inspect time <input aria-label="Inspect time" type="range" min="0" max="1000" value="0"></label><p data-instant aria-live="off"></p></figure><figure><figcaption>What smoothing costs over twenty years · 2026 USD</figcaption><div data-cost></div><p data-cause>Select a cost segment to find the input that drives it.</p><div class="smes-readouts" data-physics></div></figure></section>`;
  const q = <T extends Element>(s:string) => host.querySelector<T>(s)!;
  const controls = q<HTMLElement>('.smes-controls');
  const sliders = [ ['fcHz','Smoothing corner',Math.log(CORNER_ROWS[0].fcHz),0,.01], ['fieldT','Peak field',2,8,.1], ['sMin','Minimum current fraction',.3,.9,.01], ['tapePriceUSDm','REBCO tape price',0,60,1], ['supercapPriceUSDkWh','Supercapacitor price',3000,40000,100] ] as const;
  controls.innerHTML = sliders.map(([key,label,min,max,step])=>`<label data-control="${key}">${label}<output></output><input aria-label="${label}" data-key="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`).join('');
  const power = q<HTMLElement>('[data-power]'), cost = q<HTMLElement>('[data-cost]');
  let result = evaluateExplorerScenario(state);
  function excerpt(){const t=result.trace,n=t.timeS.findIndex(v=>v>20),end=n<0?t.timeS.length:n;return {...t,timeS:t.timeS.slice(0,end),loadMW:t.loadMW.slice(0,end),gridMW:t.gridMW.slice(0,end),storeMW:t.storeMW.slice(0,end),energyMJ:t.energyMJ.slice(0,end)};}
  function inspect() {
    const t=excerpt(), i=Math.round(cursor*(t.timeS.length-1)), x=48+cursor*700;
    power.querySelectorAll('[data-cursor]').forEach(el=>{el.setAttribute('x1',String(x));el.setAttribute('x2',String(x));});
    q<HTMLElement>('[data-instant]').textContent=`${t.timeS[i].toFixed(2)} s · load ${t.loadMW[i].toFixed(1)} MW · grid ${t.gridMW[i].toFixed(1)} MW · store ${t.storeMW[i].toFixed(1)} MW (positive supplies load) · energy ${t.energyMJ[i].toFixed(1)} MJ`;
    q<HTMLInputElement>('[aria-label="Inspect time"]').value=String(cursor*1000);
  }
  function render() {
    result=evaluateExplorerScenario(state);
    const a=MAGNET_ARCHITECTURES.find(a=>a.id===state.architectureId)!;
    q<HTMLElement>('[data-design]').textContent=`${a.label} · ${state.bus==='dc'?'800 V DC bus':'Grid connection'}`;
    for(const [key] of sliders) {
      const label=q<HTMLLabelElement>(`[data-control="${key}"]`), input=label.querySelector('input')!;
      label.hidden=key==='tapePriceUSDm'&&!a.label.includes('REBCO');
      if(key==='fieldT'){input.disabled=!a.fieldRangeT;if(a.fieldRangeT){input.min=String(a.fieldRangeT[0]);input.max=String(a.fieldRangeT[1]);}}
      input.value=String(key==='fcHz'?Math.log(state[key]):state[key]);
      label.querySelector('output')!.textContent=key==='fieldT'&&!a.fieldRangeT?'—':key==='fcHz'?`${state.fcHz.toFixed(2)} Hz`:key==='fieldT'?`${state.fieldT.toFixed(1)} T`:key==='tapePriceUSDm'?`$${state[key]}/m`:key==='supercapPriceUSDkWh'?`$${state[key].toLocaleString()}/kWh`:state[key].toFixed(2);
    }
    host.querySelectorAll<HTMLButtonElement>('[data-basis]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.basis===state.costBasis)));
    const t=excerpt(), x=(i:number)=>48+i/(t.timeS.length-1)*700;
    const path=(values:number[], y:(v:number)=>number)=>{const stride=Math.max(1,Math.ceil(values.length/1000));return values.flatMap((v,i)=>i%stride===0||i===values.length-1?[`${i?'L':'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`]:[]).join(' ');};
    const energyMin=t.energyMJ.reduce((a,b)=>Math.min(a,b),Infinity),energyMax=t.energyMJ.reduce((a,b)=>Math.max(a,b),-Infinity);
    const loadY=(v:number)=>158-v*4, storeY=(v:number)=>232-v*2.1, energyY=(v:number)=>370-(v-energyMin)/Math.max(1,energyMax-energyMin)*80;
    const mean=t.gridMW.reduce((a,b)=>a+b,0)/t.gridMW.length;
    power.innerHTML=`<svg viewBox="0 0 800 410" role="img" aria-label="Synchronized cluster load, grid demand, signed storage power and stored energy"><rect x="48" y="${loadY(mean+5)}" width="700" height="40" fill="var(--ap-muted)" opacity=".12"/><text x="50" y="20">Load — · Grid ━ · 10 MW band</text><path d="${path(t.loadMW,loadY)}" fill="none" stroke="var(--ap-muted)" stroke-dasharray="4 4"/><path d="${path(t.gridMW,loadY)}" fill="none" stroke="var(--ap-accent)" stroke-width="2"/><path d="M48,232 ${path(t.storeMW,storeY).replace(/^M/,'L')} L748,232 Z" fill="var(--ap-accent)" opacity=".3"/><path d="M48,232 H748" stroke="var(--ap-line)"/><text x="50" y="184">Store: supplies ↑ / absorbs ↓</text><path d="${path(t.energyMJ,energyY)}" fill="none" stroke="var(--ap-ink)" stroke-width="2"/><text x="50" y="290">Full-duty energy excursion ${t.energyRangeMJ.toFixed(1)} MJ</text><text x="48" y="400">0 s</text><text x="700" y="400">${t.timeS.at(-1)!.toFixed(0)} s</text><line data-cursor x1="48" x2="48" y1="28" y2="375" stroke="var(--ap-ink)" opacity=".5"/></svg>`;
    const rows=[['Selected SMES',result.costs.smes],['Supercapacitor',result.costs.supercap],['Site LFP',result.costs.lfp]] as const;
    const max=Math.max(1,...rows.map(([,v])=>v.totalM!==null&&Number.isFinite(v.totalM)?v.totalM:0))*1.08;
    cost.innerHTML=`<svg viewBox="0 0 800 250" aria-label="Twenty year cost comparison">${rows.map(([label,v],i)=>{let left=150;return `<text x="0" y="${39+i*72}">${label}</text>`+(v.converterM===null||v.storageM===null||v.operationsM===null?`<rect x="150" y="${20+i*72}" width="${(v.totalM??0)/max*550}" height="30" fill="var(--ap-muted)"/>`:(['converterM','storageM','operationsM'] as const).map((key,j)=>{const w=v[key]!==null&&Number.isFinite(v[key])?v[key]/max*550:0, segment=`<rect role="button" tabindex="0" aria-label="${label} ${['converter','storage hardware','operations'][j]} ${money(v[key])}" data-segment="${j}" data-row="${i}" x="${left}" y="${20+i*72}" width="${w}" height="30" fill="var(--ap-${['muted','accent','ink'][j]})" opacity="${j===2?.65:1}"/>`;left+=w;return segment;}).join(''))+`<text x="${150+(v.totalM??0)/max*550+8}" y="${40+i*72}">${money(v.totalM)}</text>`;}).join('')}<text x="150" y="246">Converter · Storage hardware · Operations</text></svg>`;
    q<HTMLElement>('[data-physics]').innerHTML=`<span>Magnetic pressure<strong>${numeric(result.magneticPressureMPa)} MPa</strong></span><span>Cycling heat → wall<strong>${numeric(result.coldLossW,0)} W → ${numeric(result.wallPowerKW)} kW</strong></span><span>Storage-side converter<strong>${numeric(result.storageSideRatingMVA)} MVA</strong></span>`;
    inspect();
  }
  function change(next:ExplorerScenario){state={...next};render();onChange({...state});}
  controls.addEventListener('input',e=>{const el=e.target as HTMLInputElement, key=el.dataset.key as keyof ExplorerScenario;change({...state,[key]:key==='fcHz'?Math.exp(Number(el.value)):Number(el.value)});},{signal});
  host.querySelectorAll<HTMLButtonElement>('[data-basis]').forEach(b=>b.addEventListener('click',()=>change({...state,costBasis:b.dataset.basis as ExplorerScenario['costBasis']}),{signal}));
  host.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(button=>button.addEventListener('click',()=>{const i=Number(button.dataset.preset), next={...DEFAULT_EXPLORER_SCENARIO};if(i===1)next.fcHz=.05;if(i===2){next.architectureId='nbti-solenoid';next.fieldT=5.5;next.sMin=.87;next.costBasis='built-median';}if(i===3)next.bus='dc';change(next);},{signal}));
  q<HTMLInputElement>('[aria-label="Inspect time"]').addEventListener('input',e=>{cursor=Number((e.target as HTMLInputElement).value)/1000;inspect();},{signal});
  function point(e:PointerEvent){const box=power.querySelector('svg')!.getBoundingClientRect();cursor=Math.max(0,Math.min(1,((e.clientX-box.left)/box.width*800-48)/700));inspect();}
  power.addEventListener('pointerdown',e=>{power.setPointerCapture(e.pointerId);point(e);},{signal});power.addEventListener('pointermove',point,{signal});
  function highlight(e:Event){const el=(e.target as Element).closest('[data-segment]');if(!el)return;const i=Number(el.getAttribute('data-segment')), row=Number(el.getAttribute('data-row')), key=i===1&&row===1?'supercapPriceUSDkWh':['sMin','tapePriceUSDm','fieldT'][i];controls.querySelectorAll('[data-highlight]').forEach(el=>el.removeAttribute('data-highlight'));if(row!==2)q<HTMLElement>(`[data-control="${key}"]`).setAttribute('data-highlight','');q<HTMLElement>('[data-cause]').textContent=row===2?'Site LFP is sized to the same requested duty; smoothing corner changes that duty.':i===1&&row===1?'Supercapacitor price changes bank hardware cost.':['Minimum current changes storage-side converter rating.','Conductor price and magnetic field change storage hardware cost.','Field and cycling duty change cooling and operating electricity.'][i];}
  cost.addEventListener('pointerover',highlight,{signal});cost.addEventListener('click',highlight,{signal});cost.addEventListener('focusin',highlight,{signal});cost.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();highlight(e);}},{signal});
  render();return ()=>{abort.abort();host.replaceChildren();};
}
